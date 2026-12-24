import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, MANAGE_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { LATE_AFTER, hhmm, todayBkk } from "@/lib/time";

export default function AttendancePage(props: {
  searchParams: Promise<{ date?: string; month?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <AttendanceContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function AttendanceContent({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; month?: string }>;
}) {
  const me = await getMe();
  if (!MANAGE_ROLES.includes(me.role)) redirect("/");
  const { date: dateParam } = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam ?? "") ? (dateParam as string) : todayBkk();

  const rows = await getSql()`
    select e.emp_no, e.full_name,
      min(l.scanned_at) filter (where l.direction = 'IN') as first_in,
      min(l.scanned_at) filter (where l.direction = 'OUT') as first_out
    from employees e
    left join attendance_logs l on l.employee_id = e.id
      and (l.scanned_at at time zone 'Asia/Bangkok')::date = ${date}::date
    where e.company_id = ${me.companyId} and e.status = 'active'
    group by e.id, e.emp_no, e.full_name
    order by e.emp_no`;

  return (
    <main className="mx-auto flex max-w-[440px] flex-col gap-4 px-[14px] pb-6 pt-2">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">การเข้างาน</h1>
        <Link href="/" className="text-sm text-[var(--brand)]">กลับหน้าแรก</Link>
      </header>
      <form className="flex gap-2">
        <input type="date" name="date" defaultValue={date} className="flex-1 rounded-xl border border-[var(--line)] px-3 py-2" />
        <button type="submit" className="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm text-white">ดู</button>
      </form>
      <a
        href={`/api/attendance/export?month=${date.slice(0, 7)}`}
        className="rounded-xl border border-[var(--line)] px-4 py-2 text-center text-sm"
      >
        ส่งออก CSV ของเดือน {date.slice(0, 7)}
      </a>
      <ul className="flex flex-col gap-2">
        {rows.map((r: Record<string, any>) => {
          const firstIn = r.first_in ? new Date(r.first_in) : null;
          const firstOut = r.first_out ? new Date(r.first_out) : null;
          const late = firstIn !== null && hhmm(firstIn) > LATE_AFTER;
          const hours = firstIn && firstOut && firstOut > firstIn
            ? ((firstOut.getTime() - firstIn.getTime()) / 3600000).toFixed(2)
            : "-";
          const status = !firstIn ? "ไม่มา" : late ? "มาสาย" : "มา";
          return (
            <li key={String(r.emp_no)} className="card p-3">
              <div className="flex justify-between">
                <span className="font-medium">{String(r.full_name)}</span>
                <span className="text-xs text-[var(--muted)]">{status}</span>
              </div>
              <p className="text-xs text-[var(--muted)]">
                {String(r.emp_no)} · เข้า {hhmm(firstIn)} · ออก {hhmm(firstOut)} · {hours} ชม.
              </p>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
