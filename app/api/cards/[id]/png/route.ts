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
    select c.qr_token, e.emp_no, e.full_name, e.position, co.name as company_name
    from employee_cards c
    join employees e on e.id = c.employee_id
    join companies co on co.id = e.company_id
    where c.id = ${id} and c.revoked_at is null and e.company_id = ${me.companyId}`)[0] as
    Record<string, any> | undefined;
  if (!row) return new Response("not found", { status: 404 });

  const W = 600, H = 950;
  const canvas = createCanvas(W, H);
  const g = canvas.getContext("2d");
  g.fillStyle = "#FFFFFF";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#F87171"; // soft red header band (mockup palette)
  g.fillRect(0, 0, W, 150);
  g.fillStyle = "#FFFFFF";
  g.font = "36px NotoThaiBold";
  g.textAlign = "center";
  g.fillText(String(row.company_name).slice(0, 40), W / 2, 90);

  const qrPng = await QRCode.toBuffer(String(row.qr_token), { width: 360, margin: 1 });
  const qr = await loadImage(qrPng);
  g.drawImage(qr, (W - 360) / 2, 220, 360, 360);

  g.fillStyle = "#1F2937";
  g.font = "44px NotoThaiBold";
  g.fillText(String(row.full_name).slice(0, 40), W / 2, 680);
  g.font = "32px NotoThai";
  g.fillStyle = "#4B5563";
  g.fillText(String(row.emp_no), W / 2, 740);
  if (row.position) g.fillText(String(row.position).slice(0, 40), W / 2, 790);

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
