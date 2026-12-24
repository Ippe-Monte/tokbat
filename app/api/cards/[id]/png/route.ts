import path from "node:path";
import { GlobalFonts, createCanvas, loadImage } from "@napi-rs/canvas";
import QRCode from "qrcode";
import { getMe, ADMIN_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";

// Thai-capable font (Noto Sans Thai, OFL) so names in Thai render instead of boxes.
const FONT_DIR = path.join(process.cwd(), "node_modules/@fontsource/noto-sans-thai/files");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "noto-sans-thai-thai-400-normal.woff"), "NotoThai");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "noto-sans-thai-thai-700-normal.woff"), "NotoThaiBold");

// Owner and admin only: employees cannot download their own card.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await getMe();
  if (!ADMIN_ROLES.includes(me.role)) return new Response("forbidden", { status: 403 });
  const { id } = await ctx.params;

  const row = (await getSql()`
    select c.qr_token, e.emp_no, e.full_name, e.position, co.name as company_name, co.logo_url, u.photo_url
    from employee_cards c
    join employees e on e.id = c.employee_id
    join companies co on co.id = e.company_id
    left join app_users u on u.id = e.user_id
    where c.id = ${id} and c.revoked_at is null and e.company_id = ${me.companyId}`)[0] as
    Record<string, any> | undefined;
  if (!row) return new Response("not found", { status: 404 });

  const W = 600, H = 950;
  const canvas = createCanvas(W, H);
  const g = canvas.getContext("2d");
  const fromData = async (v: unknown) => {
    const m = /^data:image\/[a-z]+;base64,(.+)$/.exec(String(v ?? ""));
    if (!m) return null;
    try { return await loadImage(Buffer.from(m[1], "base64")); } catch { return null; }
  };
  const logo = await fromData(row.logo_url);
  const photo = await fromData(row.photo_url);

  g.fillStyle = "#FFFFFF";
  g.fillRect(0, 0, W, H);
  const hh = logo ? 190 : 150;
  g.fillStyle = "#F87171"; // soft red header band (mockup palette)
  g.fillRect(0, 0, W, hh);
  g.textAlign = "center";
  if (logo) {
    g.fillStyle = "#FFFFFF";
    g.beginPath(); g.arc(W / 2, 62, 46, 0, Math.PI * 2); g.fill();
    g.save();
    g.beginPath(); g.arc(W / 2, 62, 42, 0, Math.PI * 2); g.clip();
    const k = Math.min(84 / logo.width, 84 / logo.height);
    g.drawImage(logo, W / 2 - (logo.width * k) / 2, 62 - (logo.height * k) / 2, logo.width * k, logo.height * k);
    g.restore();
  }
  g.fillStyle = "#FFFFFF";
  g.font = "36px NotoThaiBold";
  g.fillText(String(row.company_name).slice(0, 40), W / 2, logo ? 160 : 90);

  const cs = hh + 30;
  let qrY = cs + 10, qrSize = 360;
  if (photo) {
    const r = 65, cy = cs + r;
    g.save();
    g.beginPath(); g.arc(W / 2, cy, r, 0, Math.PI * 2); g.clip();
    g.drawImage(photo, W / 2 - r, cy - r, r * 2, r * 2);
    g.restore();
    g.strokeStyle = "#FFD9E6"; g.lineWidth = 6;
    g.beginPath(); g.arc(W / 2, cy, r, 0, Math.PI * 2); g.stroke();
    qrY = cs + 2 * r + 20; qrSize = 280;
  }
  const qrPng = await QRCode.toBuffer(String(row.qr_token), { width: 360, margin: 1 });
  const qr = await loadImage(qrPng);
  g.drawImage(qr, (W - qrSize) / 2, qrY, qrSize, qrSize);

  const ty = qrY + qrSize + 60;
  g.fillStyle = "#1F2937";
  g.font = "44px NotoThaiBold";
  g.fillText(String(row.full_name).slice(0, 40), W / 2, ty);
  g.font = "32px NotoThai";
  g.fillStyle = "#4B5563";
  g.fillText(String(row.emp_no), W / 2, ty + 56);
  if (row.position) g.fillText(String(row.position).slice(0, 40), W / 2, ty + 104);

  // Light accent strip at the bottom (blue from the mockup palette).
  g.fillStyle = "#60A5FA";
  g.fillRect(0, H - 40, W, 40);

  const png = canvas.toBuffer("image/png");
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="card-${row.emp_no}.png"`,
    },
  });
}
