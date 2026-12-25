import { getMe, MANAGE_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { loadShifts, lateAfterFor } from "@/lib/shifts";
import { TZ, hhmm } from "@/lib/time";

export async function GET(request: Request) {
  const me = await getMe();
  if (!MANAGE_ROLES.includes(me.role)) return new Response("forbidden", { status: 403 });

  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-\d{2}$/.test(month)) return new Response("bad month", { status: 400 });

  const rows = await getSql()`
    select e.emp_no, e.full_name, e.shift_id::text as shift_id,
      (l.scanned_at at time zone ${TZ})::date as day,
      min(l.scanned_at) filter (where l.direction = 'IN') as first_in,
      min(l.scanned_at) filter (where l.direction = 'OUT') as first_out
    from attendance_logs l
    join employees e on e.id = l.employee_id
    where l.company_id = ${me.companyId}
      and not exists (select 1 from app_users u where u.id = e.user_id and u.role in ('owner', 'admin'))
      and to_char(l.scanned_at at time zone ${TZ}, 'YYYY-MM') = ${month}
    group by e.emp_no, e.full_name, e.shift_id, day
    order by day, e.emp_no`;

  const cfg = await loadShifts(me.companyId);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["วันที่", "เลขพนักงาน", "ชื่อ-นามสกุล", "เข้า", "ออก", "ชั่วโมง", "สถานะ"].map(esc).join(",")];
  for (const r of rows as Record<string, any>[]) {
    const firstIn = r.first_in ? new Date(r.first_in) : null;
    const firstOut = r.first_out ? new Date(r.first_out) : null;
    const hours = firstIn && firstOut && firstOut > firstIn
      ? ((firstOut.getTime() - firstIn.getTime()) / 3600000).toFixed(2)
      : "";
    const status = !firstIn ? "ไม่มา" : hhmm(firstIn) > lateAfterFor(cfg, r.shift_id) ? "มาสาย" : "มา";
    lines.push([
      String(r.day), r.emp_no, r.full_name, hhmm(firstIn), hhmm(firstOut), hours, status,
    ].map(esc).join(","));
  }

  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${month}.csv"`,
    },
  });
}
