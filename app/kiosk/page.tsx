import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getMe, MANAGE_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { hhmm } from "@/lib/time";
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
    select e.full_name, e.emp_no, l.direction, l.scanned_at
    from attendance_logs l join employees e on e.id = l.employee_id
    where l.company_id = ${me.companyId}
      and (l.scanned_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date
    order by l.scanned_at desc limit 5`;

  return (
    <>
      <PageBar title="ตู้สแกนเข้า-ออกงาน" />
      <div className="flex flex-col gap-4 px-3.5 pt-2">
        <KioskScanner />
        <section className="card p-4">
          <h3 className="mb-2 font-semibold">ล่าสุดวันนี้</h3>
          {today.length === 0 && <p className="text-sm text-[var(--muted)]">ยังไม่มีการลงเวลาวันนี้</p>}
          <ul className="flex flex-col gap-2">
            {(today as Record<string, any>[]).map((r, i) => (
              <li key={i} className="flex items-center justify-between text-sm">
                <span>
                  <span className="font-medium">{String(r.full_name)}</span>
                  <span className="text-xs text-[var(--muted)]"> · {String(r.emp_no)} · {hhmm(r.scanned_at)}</span>
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs ${r.direction === "IN" ? "bg-[var(--ok-soft)] text-[var(--ok)]" : "bg-[var(--gray-soft)] text-[var(--ink)]"}`}>
                  {r.direction === "IN" ? "เข้า" : "ออก"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
