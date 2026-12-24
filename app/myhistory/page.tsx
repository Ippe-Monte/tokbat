import { Suspense } from "react";
import { getMe } from "@/lib/me";
import { getSql } from "@/lib/db";
import { LATE_AFTER, hhmm, todayBkk } from "@/lib/time";
import PageBar from "@/components/PageBar";

export default function MyHistoryPage(props: {
  searchParams: Promise<{ month?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <MyHistory searchParams={props.searchParams} />
    </Suspense>
  );
}

async function MyHistory({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const me = await getMe();
  const { month: monthParam } = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(monthParam ?? "") ? (monthParam as string) : todayBkk().slice(0, 7);

  const rows = await getSql()`
    select (l.scanned_at at time zone 'Asia/Bangkok')::date::text as day,
      min(l.scanned_at) filter (where l.direction = 'IN') as first_in,
      min(l.scanned_at) filter (where l.direction = 'OUT') as first_out
    from attendance_logs l join employees e on e.id = l.employee_id
    where e.user_id = ${me.userId} and e.company_id = ${me.companyId}
      and to_char(l.scanned_at at time zone 'Asia/Bangkok', 'YYYY-MM') = ${month}
    group by day order by day desc`;

  return (
    <>
      <PageBar title="ประวัติของฉัน" />
      <div className="px-3.5 pt-2">
        <form className="mb-3 flex gap-2">
          <input type="month" name="month" defaultValue={month} className="field" />
          <button type="submit" className="btn-primary">ดู</button>
        </form>
        {rows.length === 0 && <p className="text-sm text-[var(--muted)]">ยังไม่มีการลงเวลาในเดือนนี้</p>}
        <ul className="flex flex-col gap-2">
          {(rows as Record<string, any>[]).map((r) => {
            const firstIn = r.first_in ? new Date(r.first_in) : null;
            const firstOut = r.first_out ? new Date(r.first_out) : null;
            const late = firstIn !== null && hhmm(firstIn) > LATE_AFTER;
            return (
              <li key={String(r.day)} className="card flex items-center justify-between p-3">
                <div>
                  <p className="font-medium">{String(r.day)}</p>
                  <p className="text-xs text-[var(--muted)]">เข้า {hhmm(firstIn)} · ออก {hhmm(firstOut)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs ${late ? "bg-[var(--warn-soft)] text-[var(--warn)]" : "bg-[var(--ok-soft)] text-[var(--ok)]"}`}>
                  {late ? "สาย" : "ปกติ"}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
