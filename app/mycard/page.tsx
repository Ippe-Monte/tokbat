import { Suspense } from "react";
import QRCode from "qrcode";
import { getMe } from "@/lib/me";
import { getSql } from "@/lib/db";
import PageBar from "@/components/PageBar";

export default function MyCardPage() {
  return (
    <Suspense fallback={null}>
      <MyCard />
    </Suspense>
  );
}

async function MyCard() {
  const me = await getMe();
  const card = (await getSql()`
    select c.qr_token, e.emp_no, e.full_name, e.position
    from employees e
    join employee_cards c on c.employee_id = e.id and c.revoked_at is null
    where e.user_id = ${me.userId} and e.status = 'active'
    limit 1`)[0] as Record<string, any> | undefined;
  const qr = card ? await QRCode.toDataURL(String(card.qr_token), { width: 220, margin: 1 }) : null;

  return (
    <>
      <PageBar title="บัตรของฉัน" />
      <div className="px-3.5 pt-3">
        {card && qr ? (
          <section className="card flex flex-col items-center gap-3 overflow-hidden p-0">
            <div className="w-full bg-[#F87171] py-4 text-center text-lg font-bold text-white">{me.companyName}</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR บัตรพนักงาน" width={220} height={220} className="mt-2" />
            <div className="pb-5 text-center">
              <p className="text-lg font-bold">{String(card.full_name)}</p>
              <p className="text-sm text-[var(--muted)]">{String(card.emp_no)}{card.position ? ` · ${String(card.position)}` : ""}</p>
            </div>
          </section>
        ) : (
          <div className="card p-6 text-center text-sm text-[var(--muted)]">ยังไม่มีบัตรที่ใช้งานได้ ติดต่อผู้ดูแลเพื่อออกบัตร</div>
        )}
        <p className="mt-4 text-center text-xs text-[var(--muted)]">บัตรนี้ใช้สแกนเข้า-ออกงานเท่านั้น ไม่สามารถดาวน์โหลดได้</p>
      </div>
    </>
  );
}
