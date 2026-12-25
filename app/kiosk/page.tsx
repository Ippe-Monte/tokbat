import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getMe, MANAGE_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { hhmm } from "@/lib/time";
import { loadShifts, lateAfterFor } from "@/lib/shifts";
import KioskScanner from "@/components/KioskScanner";
import PageBar from "@/components/PageBar";

export default function KioskPage() {
  return (
    <Suspense fallback={null}>
      <KioskGate />
    </Suspense>
  );
}

async function KioskGate() {
  const me = await getMe();
  if (!MANAGE_ROLES.includes(me.role)) redirect("/mycard");

  const today = await getSql()`
    select e.full_name, e.emp_no, e.shift_id::text as shift_id, l.direction, l.scanned_at,
           to_char(l.scanned_at at time zone 'Asia/Bangkok', 'HH24:MI') as hm
    from attendance_logs l join employees e on e.id = l.employee_id
    where l.company_id = ${me.companyId}
      and not exists (select 1 from app_users u where u.id = e.user_id and u.role in ('owner', 'admin'))
      and (l.scanned_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date
    order by l.scanned_at desc limit 5`;

  const shiftCfg = await loadShifts(me.companyId);
  return (
    <>
      <PageBar title="ตู้สแกนเข้า-ออกงาน" />
      <div className="flex flex-col gap-3 px-3.5 pt-2">
        <KioskScanner />
        <section className="card p-3.5">
          <h3 className="mb-2 font-semibold">ล่าสุดวันนี้</h3>
          {today.length === 0 && <p className="py-4 text-center text-sm text-[var(--muted)]">ยังไม่มีการลงเวลาวันนี้</p>}
          <ul className="flex flex-col">
            {(today as Record<string, any>[]).map((r, i) => (
              <li key={i} className="flex items-center gap-3 border-b border-[var(--line)] py-2.5 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{String(r.full_name)}</div>
                  <div className="text-xs text-[var(--muted)]">{hhmm(r.scanned_at)} · {String(r.emp_no)}</div>
                </div>
                {r.direction === "IN" && String(r.hm) > lateAfterFor(shiftCfg, r.shift_id) ? <span className="chip late">มาสาย</span> : r.direction === "IN" ? <span className="chip in">เข้า IN</span> : <span className="chip out">ออก OUT</span>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
