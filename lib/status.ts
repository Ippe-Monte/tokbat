import { getSql } from "@/lib/db";
import { loadShifts, lateAfterFor, effectiveShift } from "@/lib/shifts";
import { daysInMonth, todayBkk, weekdayOf } from "@/lib/time";

export type DayStatus = "present" | "late" | "absent" | "leave" | "off" | "wait" | "na";

export const ST: Record<DayStatus, { label: string; cls: string }> = {
  present: { label: "มา", cls: "present" },
  late: { label: "สาย", cls: "late" },
  absent: { label: "ขาด", cls: "absent" },
  leave: { label: "ลา", cls: "leave" },
  off: { label: "หยุด", cls: "off" },
  wait: { label: "รอ", cls: "off" },
  na: { label: "—", cls: "off" },
};

export type Emp = {
  id: string; emp_no: string; full_name: string; position: string | null;
  status: string; start_date: string | null; resigned_at: string | null; user_id: string | null;
  off_dows: number[] | null; shift_id: string | null;
};
export type DayLog = { inT: string; outT: string; hours: number };

export type MonthData = {
  month: string;
  employees: Emp[];
  holidays: Map<string, string>;
  statusOf: (emp: Emp, ymd: string) => DayStatus;
  summary: (emp: Emp, ymd: string) => DayLog;
  counts: (ymd: string) => { work: number; here: number; absent: number; leave: number };
  monthSummary: (emp: Emp) => {
    present: number; late: number; absent: number; leave: number; hours: number;
    rows: Array<{ ymd: string; st: DayStatus } & DayLog>;
  };
  dayTypes: Map<string, string>;
  isWorkday: (weekday: number) => boolean;
  empWorkday: (emp: Emp, weekday: number) => boolean;
  lateAfterOf: (emp: Emp) => string;
  shiftOf: (emp: Emp) => ReturnType<typeof effectiveShift>;
};

// Loads everything needed to compute the mockup's per-day status for one month of one company.
export async function loadMonth(companyId: string, month: string): Promise<MonthData> {
  const sql = getSql();
  const [emps, hols, sched, types, logs, cfg] = await Promise.all([
    sql`select id, emp_no, full_name, position, status, start_date::text as start_date,
               resigned_at::text as resigned_at, user_id, off_dows, shift_id::text as shift_id
        from employees e
        where company_id = ${companyId}
          -- owners and admins (e.g. a master scanning device) are not counted as workers
          and not exists (select 1 from app_users u where u.id = e.user_id and u.role in ('owner', 'admin'))
        order by emp_no`,
    sql`select day::text as day, name from holidays
        where company_id = ${companyId} and to_char(day, 'YYYY-MM') = ${month}`,
    sql`select weekday, is_workday from company_weekly_schedule where company_id = ${companyId}`,
    sql`select employee_id, day::text as day, day_type from employee_day_types
        where company_id = ${companyId} and to_char(day, 'YYYY-MM') = ${month}`,
    sql`select employee_id, day::text as day,
               min(to_char(scanned_at at time zone 'Asia/Bangkok', 'HH24:MI')) filter (where direction = 'IN') as in_t,
               max(to_char(scanned_at at time zone 'Asia/Bangkok', 'HH24:MI')) filter (where direction = 'OUT') as out_t,
               extract(epoch from (max(scanned_at) filter (where direction = 'OUT') - min(scanned_at) filter (where direction = 'IN'))) as secs
        from (
          -- an OUT scan before noon on a night shift belongs to the previous work day
          select l.employee_id, l.direction, l.scanned_at,
                 case when s.id is not null and s.end_time <= s.start_time and l.direction = 'OUT'
                           and (l.scanned_at at time zone 'Asia/Bangkok')::time < time '12:00'
                      then (l.scanned_at at time zone 'Asia/Bangkok')::date - 1
                      else (l.scanned_at at time zone 'Asia/Bangkok')::date end as day
          from attendance_logs l
          join employees e on e.id = l.employee_id
          left join shifts s on s.id = e.shift_id
          where l.company_id = ${companyId}
            and l.scanned_at >= ((${month} || '-01')::date - 2)
            and l.scanned_at < ((${month} || '-01')::date + interval '1 month' + interval '2 days')
        ) x
        where to_char(day, 'YYYY-MM') = ${month}
        group by employee_id, day`,
    loadShifts(companyId),
  ]);

  const employees = emps as unknown as Emp[];
  const holidays = new Map<string, string>();
  for (const h of hols as Record<string, any>[]) holidays.set(String(h.day), String(h.name));
  const wd = new Map<number, boolean>();
  for (const s of sched as Record<string, any>[]) wd.set(Number(s.weekday), Boolean(s.is_workday));
  const isWorkday = (w: number) => wd.get(w) ?? (w >= 1 && w <= 5);
  // Own weekly days off of an employee replace the company's weekly schedule (null = follow the company).
  const empWorkday = (e: Emp, w: number) => (e.off_dows ? !e.off_dows.map(Number).includes(w) : isWorkday(w));
  const dayTypes = new Map<string, string>();
  for (const t of types as Record<string, any>[]) dayTypes.set(`${t.employee_id}|${t.day}`, String(t.day_type));
  const logMap = new Map<string, { in_t: string | null; out_t: string | null; secs: number | null }>();
  for (const l of logs as Record<string, any>[]) {
    logMap.set(`${l.employee_id}|${l.day}`, {
      in_t: l.in_t ? String(l.in_t) : null,
      out_t: l.out_t ? String(l.out_t) : null,
      secs: l.secs === null || l.secs === undefined ? null : Number(l.secs),
    });
  }
  const today = todayBkk();
  const lateAfterOf = (e: Emp) => lateAfterFor(cfg, e.shift_id);
  const shiftOf = (e: Emp) => effectiveShift(cfg, e.shift_id);

  const statusOf = (emp: Emp, ymd: string): DayStatus => {
    if (emp.start_date && ymd < emp.start_date) return "na";
    if (emp.resigned_at && ymd > emp.resigned_at) return "na";
    const dt = dayTypes.get(`${emp.id}|${ymd}`);
    if (dt === "leave") return "leave";
    const isWork = dt === "work" || (!holidays.has(ymd) && dt !== "off" && empWorkday(emp, weekdayOf(ymd)));
    if (!isWork) return "off";
    const l = logMap.get(`${emp.id}|${ymd}`);
    if (!l?.in_t) return ymd >= today ? "wait" : "absent";
    return l.in_t > lateAfterFor(cfg, emp.shift_id) ? "late" : "present";
  };
  const summary = (emp: Emp, ymd: string): DayLog => {
    const l = logMap.get(`${emp.id}|${ymd}`);
    return {
      inT: l?.in_t ?? "—",
      outT: l?.out_t ?? "—",
      hours: l?.secs && l.secs > 0 ? l.secs / 3600 : 0,
    };
  };
  const counts = (ymd: string) => {
    let work = 0, here = 0, absent = 0, leave = 0;
    for (const e of employees) {
      const st = statusOf(e, ymd);
      if (st === "na" || st === "off") continue;
      if (st === "leave") { leave++; continue; }
      work++;
      if (st === "present" || st === "late") here++;
      if (st === "absent") absent++;
    }
    return { work, here, absent, leave };
  };
  const monthSummary = (emp: Emp) => {
    const res = { present: 0, late: 0, absent: 0, leave: 0, hours: 0, rows: [] as Array<{ ymd: string; st: DayStatus } & DayLog> };
    for (const ymd of daysInMonth(month)) {
      const st = statusOf(emp, ymd);
      if (st === "na") continue;
      const sm = summary(emp, ymd);
      if (st === "present") res.present++;
      if (st === "late") res.late++;
      if (st === "absent") res.absent++;
      if (st === "leave") res.leave++;
      res.hours += sm.hours;
      if (st === "present" || st === "late" || st === "absent" || st === "leave") res.rows.push({ ymd, st, ...sm });
    }
    return res;
  };

  return { month, employees, holidays, statusOf, summary, counts, monthSummary, dayTypes, isWorkday, empWorkday, lateAfterOf, shiftOf };
}
