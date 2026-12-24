import QRCode from "qrcode";

// HTML twin of the downloadable card PNG (same layout: red header, QR, name, number, blue strip).
export default async function CardPreview({
  company, name, empNo, position, token,
}: { company: string; name: string; empNo: string; position?: string | null; token: string | null }) {
  const qr = token ? await QRCode.toDataURL(token, { width: 360, margin: 1 }) : null;
  return (
    <div className="cardcv" style={{ background: "#fff", overflow: "hidden", aspectRatio: "600 / 950", display: "flex", flexDirection: "column" }}>
      <div style={{ background: "#F87171", color: "#fff", fontWeight: 700, textAlign: "center", padding: "6% 4%", fontSize: 15 }}>{company}</div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 8%", textAlign: "center" }}>
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="QR บัตรพนักงาน" style={{ width: "72%", maxWidth: 220 }} />
        ) : (
          <div style={{ color: "#6B7787", fontSize: 13 }}>ยังไม่มีบัตรที่ใช้งานได้</div>
        )}
        <div style={{ color: "#1F2937", fontWeight: 700, fontSize: 17, marginTop: 10 }}>{name}</div>
        <div style={{ color: "#4B5563", fontSize: 13 }}>{empNo}</div>
        {position && <div style={{ color: "#4B5563", fontSize: 13 }}>{position}</div>}
      </div>
      <div style={{ background: "#60A5FA", height: "4.2%" }} />
    </div>
  );
}
