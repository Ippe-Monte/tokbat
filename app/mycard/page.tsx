import { Suspense } from "react";
import { getMe } from "@/lib/me";
import { getSql } from "@/lib/db";
import PageBar from "@/components/PageBar";
import CardPreview from "@/components/CardPreview";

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
    select c.qr_token, e.emp_no, e.full_name, e.position, e.status, coalesce(e.photo_url, u.photo_url) as photo_url, co.logo_url, co.card_logo_pos, co.card_logo_size
    from employees e
    left join app_users u on u.id = e.user_id
    left join companies co on co.id = e.company_id
    left join employee_cards c on c.employee_id = e.id and c.revoked_at is null
    where e.user_id = ${me.userId}
    order by (e.status = 'active') desc limit 1`)[0] as Record<string, any> | undefined;

  return (
    <>
      <PageBar title="บัตรของฉัน" />
      <div className="flex flex-col gap-3 px-3.5 pt-2">
        {card ? (
          <div className="card" style={{ padding: "18px 14px" }}>
            <CardPreview logoPos={String(card.card_logo_pos)} logoSize={String(card.card_logo_size)} logo={card.logo_url ? String(card.logo_url) : null} photo={card.photo_url ? String(card.photo_url) : null} company={me.companyName} name={String(card.full_name)} empNo={String(card.emp_no)}
              position={card.position ? String(card.position) : null}
              token={card.status === "active" && card.qr_token ? String(card.qr_token) : null} />
            <div style={{ textAlign: "center" }}>
              {card.status === "active" ? <span className="chip in">ใช้งาน</span> : <span className="chip off">ออกจากงานแล้ว</span>}
              <span className="muted" style={{ marginLeft: 6 }}>
                {card.qr_token ? "ยื่นบัตรนี้ให้เครื่องสแกนหน้าตู้" : "ยังไม่มีบัตรที่ใช้งานได้ ติดต่อผู้ดูแลเพื่อออกบัตร"}
              </span>
            </div>
          </div>
        ) : (
          <div className="card"><div className="empty">บัญชีนี้ยังไม่ได้เป็นพนักงานในระบบ ติดต่อผู้ดูแล</div></div>
        )}
        <p className="muted" style={{ textAlign: "center" }}>บัตรนี้ใช้สแกนเข้า-ออกงานเท่านั้น ไม่สามารถดาวน์โหลดได้</p>
      </div>
    </>
  );
}
