// Company logo layout on the employee card (shared by the HTML preview and the PNG).
export const LOGO_SIZES: Record<string, number> = { s: 100, m: 150, l: 200 }; // diameter in PNG pixels (card is 600 wide)
export const LOGO_POS_LABEL: Record<string, string> = { top: "บน (กลาง)", left: "ซ้าย", right: "ขวา" };
export const LOGO_SIZE_LABEL: Record<string, string> = { s: "เล็ก", m: "กลาง", l: "ใหญ่" };
export function logoStyle(pos?: unknown, size?: unknown) {
  const p = ["top", "left", "right"].includes(String(pos)) ? String(pos) : "top";
  const s = ["s", "m", "l"].includes(String(size)) ? String(size) : "m";
  return { pos: p, size: s, diameter: LOGO_SIZES[s] };
}
