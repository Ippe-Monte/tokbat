import QRCode from "qrcode";
import { logoStyle } from "@/lib/cardStyle";

// HTML twin of the downloadable card PNG: red header (company logo + name), employee photo, QR, name, number, blue strip.
export default async function CardPreview({
  company, name, empNo, position, token, logo, photo, logoPos, logoSize,
}: {
  company: string; name: string; empNo: string; position?: string | null; token: string | null;
  logo?: string | null; photo?: string | null; logoPos?: string | null; logoSize?: string | null;
}) {
  const qr = token ? await QRCode.toDataURL(token, { width: 360, margin: 1 }) : null;
  const ls = logoStyle(logoPos, logoSize);
  const side = ls.pos !== "top";
  const logoEl = logo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt="" style={{ width: `${(ls.diameter / 600) * 100}%`, aspectRatio: "1", flex: "none", borderRadius: "50%", background: "#fff", objectFit: "contain", padding: 2 }} />
  ) : null;
  return (
    <div className="cardcv" style={{ background: "#fff", overflow: "hidden", aspectRatio: "600 / 950", display: "flex", flexDirection: "column" }}>
      <div style={{ background: "#F87171", color: "#fff", fontWeight: 700, textAlign: "center", padding: "5% 5%", fontSize: 15, display: "flex", flexDirection: side ? (ls.pos === "left" ? "row" : "row-reverse") : "column", alignItems: "center", justifyContent: "center", gap: side ? 12 : 6 }}>
        {logoEl}
        <span style={{ flex: side ? 1 : undefined }}>{company}</span>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 8%", textAlign: "center" }}>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" style={{ width: "40%", aspectRatio: "1", borderRadius: "50%", objectFit: "cover", border: "3px solid #FFD9E6" }} />
        )}
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="QR บัตรพนักงาน" style={{ width: photo ? "44%" : "72%", maxWidth: 220 }} />
        ) : (
          <div style={{ color: "#6B7787", fontSize: 13 }}>ยังไม่มีบัตรที่ใช้งานได้</div>
        )}
        <div style={{ color: "#1F2937", fontWeight: 700, fontSize: 17, marginTop: 6 }}>{name}</div>
        <div style={{ color: "#4B5563", fontSize: 13 }}>{empNo}</div>
        {position && <div style={{ color: "#4B5563", fontSize: 13 }}>{position}</div>}
      </div>
      <div style={{ background: "#60A5FA", height: "4.2%" }} />
    </div>
  );
}
