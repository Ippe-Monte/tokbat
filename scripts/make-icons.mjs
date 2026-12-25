// Draws the TokBat app icon (full-bleed gradient + big ID card with QR, clock and check) at several sizes.
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";

function draw(size, { rounded }) {
  const c = createCanvas(size, size);
  const g = c.getContext("2d");
  const s = size / 512;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x * s, y * s, w * s, h * s, r * s); };

  // background: sky blue -> mint, with soft yellow and pink glows
  if (rounded) { rr(0, 0, 512, 512, 112); g.save(); g.clip(); }
  const bg = g.createLinearGradient(0, 0, 512 * s, 512 * s);
  bg.addColorStop(0, "#3F9BE0"); bg.addColorStop(1, "#5CCB9E");
  g.fillStyle = bg; g.fillRect(0, 0, size, size);
  const glow = (cx, cy, r, col) => {
    const rg = g.createRadialGradient(cx * s, cy * s, 0, cx * s, cy * s, r * s);
    rg.addColorStop(0, col); rg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rg; g.fillRect(0, 0, size, size);
  };
  glow(430, 70, 260, "rgba(255,230,120,.75)");
  glow(60, 470, 230, "rgba(255,170,200,.55)");

  // card (safe zone: content stays inside the central ~80% for maskable icons)
  g.save();
  g.shadowColor = "rgba(20,50,90,.35)"; g.shadowBlur = 28 * s; g.shadowOffsetY = 12 * s;
  g.fillStyle = "#FFFFFF"; rr(118, 78, 276, 356, 38); g.fill();
  g.restore();
  // lanyard hole + header band
  g.fillStyle = "#DCEFFC"; rr(118, 78, 276, 104, 38); g.fill();
  g.fillStyle = "#DCEFFC"; g.fillRect(118 * s, 140 * s, 276 * s, 42 * s);
  g.fillStyle = "#3F9BE0"; rr(226, 96, 60, 14, 7); g.fill();
  // avatar
  g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(186 * s, 150 * s, 30 * s, 0, 7); g.fill();
  g.fillStyle = "#3F9BE0"; g.beginPath(); g.arc(186 * s, 142 * s, 11 * s, 0, 7); g.fill();
  g.beginPath(); g.ellipse(186 * s, 172 * s, 19 * s, 12 * s, 0, Math.PI, 0); g.fill();
  // name lines
  g.fillStyle = "#9CB8D3"; rr(232, 130, 118, 12, 6); g.fill(); rr(232, 156, 80, 12, 6); g.fill();
  // QR
  const qx = 156, qy = 208, cell = 12, n = 16;
  g.fillStyle = "#1E3A5F";
  const finder = (fx, fy) => { rr(fx, fy, 7 * cell, 7 * cell, 8); g.fill(); g.fillStyle = "#fff"; rr(fx + cell, fy + cell, 5 * cell, 5 * cell, 4); g.fill(); g.fillStyle = "#1E3A5F"; rr(fx + 2 * cell, fy + 2 * cell, 3 * cell, 3 * cell, 3); g.fill(); };
  const pat = [[8,1],[10,0],[12,2],[9,3],[14,1],[11,4],[13,5],[8,6],[15,3],[10,7],[12,8],[14,9],[9,10],[11,11],[13,10],[15,12],[8,13],[10,14],[12,13],[14,15],[0,9],[2,10],[4,9],[6,11],[1,12],[3,13],[5,12],[7,14],[2,15],[4,14],[9,8],[8,11],[1,8],[6,9]];
  finder(qx, qy); finder(qx + (n - 7) * cell, qy); finder(qx, qy + (n - 7) * cell);
  for (const [i, j] of pat) { rr(qx + i * cell + 1, qy + j * cell + 1, cell - 2, cell - 2, 3); g.fill(); }

  // clock badge with check
  g.save();
  g.shadowColor = "rgba(20,50,90,.4)"; g.shadowBlur = 20 * s; g.shadowOffsetY = 8 * s;
  g.fillStyle = "#FFD84D"; g.beginPath(); g.arc(372 * s, 372 * s, 78 * s, 0, 7); g.fill();
  g.restore();
  g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(372 * s, 372 * s, 60 * s, 0, 7); g.fill();
  g.strokeStyle = "#1E3A5F"; g.lineWidth = 9 * s; g.lineCap = "round";
  g.beginPath(); g.moveTo(372 * s, 372 * s); g.lineTo(372 * s, 330 * s); g.moveTo(372 * s, 372 * s); g.lineTo(402 * s, 388 * s); g.stroke();
  g.fillStyle = "#26B07A"; g.beginPath(); g.arc(424 * s, 424 * s, 30 * s, 0, 7); g.fill();
  g.strokeStyle = "#FFFFFF"; g.lineWidth = 8 * s;
  g.beginPath(); g.moveTo(410 * s, 424 * s); g.lineTo(421 * s, 435 * s); g.lineTo(440 * s, 412 * s); g.stroke();
  if (rounded) g.restore();
  return c.toBuffer("image/png");
}

const out = (name, size, opt) => writeFileSync(`public/${name}`, draw(size, opt));
out("icon-512.png", 512, { rounded: false });   // full-bleed: also safe as maskable
out("icon-192.png", 192, { rounded: false });
out("apple-touch-icon.png", 180, { rounded: false });
out("icon-rounded-512.png", 512, { rounded: true });
writeFileSync("app/favicon-32.png", draw(32, { rounded: true }));
console.log("ok");
