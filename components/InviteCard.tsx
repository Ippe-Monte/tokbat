import QRCode from "qrcode";
import { getSql } from "@/lib/db";
import { regenerateInvite } from "@/app/actions";

// Mockup "รหัสเชิญพนักงาน": one big code, its expiry and "สร้างรหัสใหม่".
export default async function InviteCard({ companyId }: { companyId: string }) {
  const rows = await getSql()`
    select code, expires_at from invite_codes
    where company_id = ${companyId} and revoked_at is null
      and (expires_at is null or expires_at > now())
    order by created_at desc limit 1`;
  const invite = rows[0] as { code: string; expires_at: string | null } | undefined;
  const qr = invite ? await QRCode.toDataURL(invite.code, { width: 140, margin: 1 }) : null;

  return (
    <section className="card">
      <div className="cardhead"><h3>รหัสเชิญพนักงาน</h3></div>
      <div className="muted">พนักงานใช้รหัสนี้เพื่อเข้าร่วมองค์กร</div>
      {invite ? (
        <>
          <div className="codebox">{invite.code}</div>
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`QR รหัสเชิญ ${invite.code}`} width={140} height={140} className="mx-auto" />
          )}
          <div className="muted" style={{ textAlign: "center" }}>
            {invite.expires_at
              ? `ใช้ได้ถึง ${new Date(invite.expires_at).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" })}`
              : "ไม่มีวันหมดอายุ"}
          </div>
        </>
      ) : (
        <div className="muted" style={{ textAlign: "center" }}>ยังไม่มีรหัสที่ใช้งานได้</div>
      )}
      <form action={regenerateInvite}>
        <button type="submit" className="btn ghost" style={{ marginTop: 8 }}>สร้างรหัสใหม่</button>
      </form>
    </section>
  );
}
