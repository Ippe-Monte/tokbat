import { Suspense } from "react";
import Link from "next/link";
import { getMe, ADMIN_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { addHoliday, deleteHoliday, setWeekday } from "@/app/actions";
import { daysInMonth, todayBkk, weekdayOf } from "@/lib/time";

const THAI_WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const ERRORS: Record<string, string> = {
  forbidden: "ไม่มีสิทธิ์ทำรายการนี้",
  holiday: "กรุณากรอกวันและชื่อวันหยุด",
};

export default function CalendarPage(props: {
  searchParams: Promise<{ month?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <CalendarContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function CalendarContent({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; error?: string }>;
}) {
  const me = await getMe();
  const params = await searchParams;
  const today = todayBkk();
  const month = /^\d{4}-\d{2}$/.test(params.month ?? "") ? (params.month as string) : today.slice(0, 7);
  const sql = getSql();
  const days = daysInMonth(month);

  const [holidays, schedule, presentRows, employees] = await Promise.all([
    sql`select id, day, name from holidays
        where company_id = ${me.companyId} and to_char(day, 'YYYY-MM') = ${month}
        order by day`,
    sql`select weekday, is_workday from company_weekly_schedule where company_id = ${me.companyId}`,
    sql`select distinct e.full_name, e.id as employee_id,
          (l.scanned_at at time zone 'Asia/Bangkok')::date::text as day
        from attendance_logs l join employees e on e.id = l.employee_id
        where l.company_id = ${me.companyId} and l.direction = 'IN'
          and to_char(l.scanned_at at time zone 'Asia/Bangkok', 'YYYY-MM') = ${month}`,
    sql`select id, full_name from employees
        where company_id = ${me.companyId} and status = 'active' order by emp_no`,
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

  // Team view: only shows who came or did not come on each past workday.
  const visibleDays = days.filter((d) => d <= today);

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-5 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">ปฏิทินทีม</h1>
        <Link href="/" className="text-sm text-blue-600">กลับหน้าแรก</Link>
      </header>

      <form className="flex gap-2">
        <input type="month" name="month" defaultValue={month} className="flex-1 rounded-xl border border-gray-300 px-3 py-2" />
        <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 text-sm text-white">ดู</button>
      </form>

      {params.error && ERRORS[params.error] && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{ERRORS[params.error]}</p>
      )}

      <ul className="flex flex-col gap-2">
        {visibleDays.length === 0 && <li className="text-sm text-gray-500">ยังไม่มีวันที่ผ่านมาในเดือนนี้</li>}
        {visibleDays.map((d) => {
          const weekday = weekdayOf(d);
          const holiday = holidayByDay.get(d);
          const off = holiday || !isWorkday(weekday);
          const present = presentByDay.get(d) ?? new Set<string>();
          const absent = (employees as Record<string, any>[])
            .map((e) => String(e.full_name))
            .filter((n) => !present.has(n));
          return (
            <li key={d} className="rounded-2xl border border-gray-200 p-3">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{Number(d.slice(8))} ({THAI_WEEKDAYS[weekday]})</span>
                <span className="text-gray-600">{holiday ?? (off ? "วันหยุด" : "")}</span>
              </div>
              {!off && (
                <div className="mt-2 flex flex-col gap-1 text-xs">
                  <p><span className="text-green-700">มา ({present.size}):</span> {[...present].join(", ") || "-"}</p>
                  <p><span className="text-red-600">ไม่มา ({absent.length}):</span> {absent.join(", ") || "-"}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {ADMIN_ROLES.includes(me.role) && (
        <section className="flex flex-col gap-4 rounded-2xl border border-gray-200 p-4">
          <h2 className="font-semibold">วันทำงานประจำสัปดาห์</h2>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {THAI_WEEKDAYS.map((label, wd) => {
              const on = isWorkday(wd);
              return (
                <form key={wd} action={setWeekday}>
                  <input type="hidden" name="weekday" value={wd} />
                  <input type="hidden" name="is_workday" value={String(!on)} />
                  <button type="submit" className={`w-full rounded-lg py-2 ${on ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-500"}`}>
                    {label}
                  </button>
                </form>
              );
            })}
          </div>

          <h2 className="font-semibold">วันหยุดบริษัท</h2>
          <form action={addHoliday} className="flex flex-col gap-2">
            <input type="date" name="day" required className="rounded-xl border border-gray-300 px-3 py-2" />
            <input name="name" placeholder="ชื่อวันหยุด" required className="rounded-xl border border-gray-300 px-3 py-2" />
            <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 text-sm text-white">เพิ่มวันหยุด</button>
          </form>
          <ul className="flex flex-col gap-2 text-sm">
            {(holidays as Record<string, any>[]).map((h) => (
              <li key={String(h.id)} className="flex items-center justify-between">
                <span>{String(h.day).slice(0, 10)} {String(h.name)}</span>
                <form action={deleteHoliday}>
                  <input type="hidden" name="id" value={String(h.id)} />
                  <button type="submit" className="text-xs text-red-600">ลบ</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
