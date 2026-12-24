import path from "node:path";
import { GlobalFonts, createCanvas, loadImage } from "@napi-rs/canvas";
import QRCode from "qrcode";
import { getMe, ADMIN_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { logoStyle } from "@/lib/cardStyle";

// Thai-capable font (Noto Sans Thai, OFL) so names in Thai render instead of boxes.
const FONT_DIR = path.join(process.cwd(), "node_modules/@fontsource/noto-sans-thai/files");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "noto-sans-thai-thai-400-normal.woff"), "NotoThai");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "noto-sans-thai-latin-400-normal.woff"), "NotoLatin");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "noto-sans-thai-latin-700-normal.woff"), "NotoLatinBold");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "noto-sans-thai-thai-700-normal.woff"), "NotoThaiBold");

// Owner and admin only: employees cannot download their own card.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await getMe();
  if (!ADMIN_ROLES.includes(me.role)) return new Response("forbidden", { status: 403 });
  const { id } = await ctx.params;

  const row = (await getSql()`
    select c.qr_token, e.emp_no, e.full_name, e.position, co.name as company_name, co.logo_url, co.card_logo_pos, co.card_logo_size, coalesce(e.photo_url, u.photo_url) as photo_url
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
  const ls = logoStyle(row.card_logo_pos, row.card_logo_size);
  const D = logo ? ls.diameter : 0;
  const companyName = String(row.company_name);
  // Wrap the company name (Thai has no spaces, so measure and break by character).
  g.font = "36px NotoThaiBold, NotoLatinBold";
  const maxW = logo && ls.pos !== "top" ? W - D - 100 : W - 70;
  const lines: string[] = [];
  let cur = "";
  const push = (piece: string) => {
    if (g.measureText(cur + piece).width <= maxW || !cur) cur += piece;
    else { lines.push(cur.trimEnd()); cur = piece; }
  };
  for (const word of companyName.split(/(?<= )/)) {
    if (g.measureText(word).width <= maxW) push(word);
    else for (const ch of word) push(ch); // a single very long word: break by character
  }
  if (cur) lines.push(cur.trimEnd());
  const shown = lines.slice(0, 3);
  const textH = shown.length * 48;
  let hh: number;
  if (logo && ls.pos === "top") hh = 30 + D + 16 + textH + 24;
  else if (logo) hh = Math.max(D + 50, textH + 50);
  else hh = Math.max(150, textH + 60);
  g.fillStyle = "#F87171"; // soft red header band (mockup palette)
  g.fillRect(0, 0, W, hh);
  g.textAlign = "center";
  const drawLogo = (cx: number, cy: number) => {
    if (!logo) return;
    const r = D / 2;
    g.fillStyle = "#FFFFFF";
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.save();
    g.beginPath(); g.arc(cx, cy, r - 4, 0, Math.PI * 2); g.clip();
    const k = Math.min((D - 8) / logo.width, (D - 8) / logo.height);
    g.drawImage(logo, cx - (logo.width * k) / 2, cy - (logo.height * k) / 2, logo.width * k, logo.height * k);
    g.restore();
  };
  g.fillStyle = "#FFFFFF";
  g.font = "36px NotoThaiBold, NotoLatinBold";
  if (logo && ls.pos === "top") {
    drawLogo(W / 2, 30 + D / 2);
    shown.forEach((t, i) => g.fillText(t, W / 2, 30 + D + 16 + 36 + i * 48));
  } else if (logo) {
    const left = ls.pos === "left";
    drawLogo(left ? 30 + D / 2 : W - 30 - D / 2, hh / 2);
    const tx = left ? 30 + D + 20 + (W - D - 100) / 2 : 20 + (W - D - 100) / 2;
    shown.forEach((t, i) => g.fillText(t, tx, hh / 2 - textH / 2 + 36 + i * 48 - 6));
  } else {
    shown.forEach((t, i) => g.fillText(t, W / 2, hh / 2 - textH / 2 + 36 + i * 48 - 6));
  }

  const cs = hh + 30;
  const avail = H - 40 - cs;
  // Photo is as large as possible (up to 260px across) while the QR stays at least 220px.
  const pr = photo ? Math.max(55, Math.min(130, Math.floor((avail - 220 - 160 - 20) / 2))) : 0;
  const photoH = photo ? 2 * pr + 20 : 0;
  let qrY = cs + 10;
  const qrSize = Math.max(150, Math.min(photo ? 300 : 360, avail - photoH - 160));
  if (photo) {
    const cy = cs + pr;
    g.save();
    g.beginPath(); g.arc(W / 2, cy, pr, 0, Math.PI * 2); g.clip();
    const k = Math.max((pr * 2) / photo.width, (pr * 2) / photo.height);
    g.drawImage(photo, W / 2 - (photo.width * k) / 2, cy - (photo.height * k) / 2, photo.width * k, photo.height * k);
    g.restore();
    g.strokeStyle = "#FFD9E6"; g.lineWidth = 8;
    g.beginPath(); g.arc(W / 2, cy, pr, 0, Math.PI * 2); g.stroke();
    qrY = cs + photoH;
  }
  const qrPng = await QRCode.toBuffer(String(row.qr_token), { width: 360, margin: 1 });
  const qr = await loadImage(qrPng);
  g.drawImage(qr, (W - qrSize) / 2, qrY, qrSize, qrSize);

  const ty = qrY + qrSize + 50;
  g.fillStyle = "#1F2937";
  g.font = "44px NotoThaiBold, NotoLatinBold";
  g.fillText(String(row.full_name).slice(0, 40), W / 2, ty);
  g.font = "32px NotoThai, NotoLatin";
  g.fillStyle = "#4B5563";
  g.fillText(String(row.emp_no), W / 2, ty + 50);
  if (row.position) g.fillText(String(row.position).slice(0, 40), W / 2, ty + 94);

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
