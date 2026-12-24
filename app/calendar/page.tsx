import { Suspense } from "react";
import Link from "next/link";
import { getMe, ADMIN_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { addHoliday, deleteHoliday, setWeekday } from "@/app/actions";
import { daysInMonth, todayBkk, weekdayOf } from "@/lib/time";
import PageBar from "@/components/PageBar";

const THAI_WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const ERRORS: Record<string, string> = {
  forbidden: "ไม่มีสิทธิ์ทำรายการนี้",
  holiday: "กรุณากรอกวันและชื่อวันหยุด",
};

export default function CalendarPage(props: {
  searchParams: Promise<{ month?: string; day?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <CalendarContent searchParams={props.searchParams} />
    </Suspense>
  );
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function CalendarContent({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; day?: string; error?: string }>;
}) {
  const me = await getMe();
  const params = await searchParams;
  const today = todayBkk();
  const month = /^\d{4}-\d{2}$/.test(params.month ?? "") ? (params.month as string) : today.slice(0, 7);
  const days = daysInMonth(month);
  const selected = days.includes(params.day ?? "") ? (params.day as string) : null;
  const sql = getSql();

  const [holidays, schedule, presentRows, employees] = await Promise.all([
    sql`select id, day, name from holidays
        where company_id = ${me.companyId} and to_char(day, 'YYYY-MM') = ${month}
        order by day`,
    sql`select weekday, is_workday from company_weekly_schedule where company_id = ${me.companyId}`,
    sql`select distinct e.full_name, (l.scanned_at at time zone 'Asia/Bangkok')::date::text as day
        from attendance_logs l join employees e on e.id = l.employee_id
        where l.company_id = ${me.companyId} and l.direction = 'IN'
          and to_char(l.scanned_at at time zone 'Asia/Bangkok', 'YYYY-MM') = ${month}`,
    sql`select full_name from employees where company_id = ${me.companyId} and status = 'active' order by emp_no`,
  ]);

  // Default: Monday to Friday are workdays unless the company set otherwise.
  const workdayMap = new Map<number, boolean>();
  for (const s of schedule as Record<string, any>[]) workdayMap.set(Number(s.weekday), Boolean(s.is_workday));
  const isWorkday = (weekday: number) => workdayMap.get(weekday) ?? (weekday >= 1 && weekday <= 5);
  const holidayByDay = new Map<string, string>();
  for (const h of holidays as Record<string, any>[]) holidayByDay.set(String(h.day).slice(0, 10), String(h.name));

  const presentByDay = new Map<string, Set<string>>();
  for (const r of presentRows as Record<string, any>[]) {
    const set = presentByDay.get(String(r.day)) ?? new Set<string>();
    set.add(String(r.full_name));
    presentByDay.set(String(r.day), set);
  }
  const allNames = (employees as Record<string, any>[]).map((e) => String(e.full_name));

  const firstWeekday = weekdayOf(days[0]);
  const cells: Array<string | null> = [...Array(firstWeekday).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);

  const isOff = (d: string) => Boolean(holidayByDay.get(d)) || !isWorkday(weekdayOf(d));
  const sel = selected ? {
    day: selected,
    holiday: holidayByDay.get(selected),
    off: isOff(selected),
    future: selected > today,
    present: [...(presentByDay.get(selected) ?? new Set<string>())],
  } : null;

  return (
    <>
      <PageBar title="ปฏิทิน" />
      <div className="flex flex-col gap-3 px-3.5 pt-2">
        <div className="card flex items-center justify-between p-3">
          <Link href={`/calendar?month=${shiftMonth(month, -1)}`} className="btn-soft">‹</Link>
          <span className="font-semibold">{month}</span>
          <Link href={`/calendar?month=${shiftMonth(month, 1)}`} className="btn-soft">›</Link>
        </div>

        {params.error && ERRORS[params.error] && (
          <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[params.error]}</p>
        )}

        <section className="card p-3">
          <div className="mb-1 grid grid-cols-7 text-center text-xs text-[var(--muted)]">
            {THAI_WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <span key={i} />;
              const off = isOff(d);
              const hasPresent = (presentByDay.get(d)?.size ?? 0) > 0;
              const future = d > today;
              const isSel = d === selected;
              return (
                <Link
                  key={i}
                  href={`/calendar?month=${month}&day=${d}`}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm
                    ${isSel ? "bg-[var(--brand)] text-white" : off ? "text-[var(--muted)]" : "text-[var(--ink)]"}
                    ${d === today && !isSel ? "ring-2 ring-[var(--brand)]" : ""}`}
                >
                  {Number(d.slice(8))}
                  {!future && !off && (
                    <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${hasPresent ? "bg-[var(--ok)]" : "bg-[var(--danger)]"}`} />
                  )}
                  {off && <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-[var(--gray-soft)]" />}
                </Link>
              );
            })}
          </div>
          <p className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--muted)]">
            <span><span className="text-[var(--ok)]">●</span> มาทำงาน</span>
            <span><span className="text-[var(--danger)]">●</span> ไม่มา</span>
            <span>● วันหยุด</span>
          </p>
        </section>

        {sel && (
          <section className="card p-4">
            <h3 className="font-semibold">{Number(sel.day.slice(8))} · {sel.holiday ?? (sel.off ? "วันหยุด" : "วันทำงาน")}</h3>
            {!sel.off && !sel.future && (
              <div className="mt-2 flex flex-col gap-2 text-sm">
                <p><span className="text-[var(--ok)]">มา ({sel.present.length}):</span> {sel.present.join(", ") || "-"}</p>
                <p><span className="text-[var(--danger)]">ไม่มา ({allNames.filter((n) => !sel.present.includes(n)).length}):</span>{" "}
                  {allNames.filter((n) => !sel.present.includes(n)).join(", ") || "-"}</p>
              </div>
            )}
            {sel.future && <p className="mt-2 text-sm text-[var(--muted)]">ยังไม่ถึงวันที่นี้</p>}
          </section>
        )}

        {ADMIN_ROLES.includes(me.role) && (
          <section className="card flex flex-col gap-4 p-4">
            <h2 className="font-semibold">วันทำงานประจำสัปดาห์</h2>
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {THAI_WEEKDAYS.map((label, wd) => {
                const on = isWorkday(wd);
                return (
                  <form key={wd} action={setWeekday}>
                    <input type="hidden" name="weekday" value={wd} />
                    <input type="hidden" name="is_workday" value={String(!on)} />
                    <button type="submit" className={`w-full rounded-lg py-2 ${on ? "bg-[var(--ok-soft)] text-[var(--ok)]" : "bg-[var(--gray-soft)] text-[var(--muted)]"}`}>
                      {label}
                    </button>
                  </form>
                );
              })}
            </div>

            <h2 className="font-semibold">วันหยุดบริษัท</h2>
            <form action={addHoliday} className="flex flex-col gap-2">
              <input type="date" name="day" required className="field" />
              <input name="name" placeholder="ชื่อวันหยุด" required className="field" />
              <button type="submit" className="btn-primary">เพิ่มวันหยุด</button>
            </form>
            <ul className="flex flex-col gap-2 text-sm">
              {(holidays as Record<string, any>[]).map((h) => (
                <li key={String(h.id)} className="flex items-center justify-between">
                  <span>{String(h.day).slice(0, 10)} {String(h.name)}</span>
                  <form action={deleteHoliday}>
                    <input type="hidden" name="id" value={String(h.id)} />
                    <button type="submit" className="text-xs text-[var(--danger)]">ลบ</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
