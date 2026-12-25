import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, MANAGE_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { loadShifts, lateAfterFor } from "@/lib/shifts";
import { fmtHours, shiftDay, shiftMonth, thDate, thMonth, todayBkk } from "@/lib/time";
import { loadMonth, ST } from "@/lib/status";
import PageBar from "@/components/PageBar";
import MonthBody from "@/components/MonthBody";
import Icon from "@/components/Icon";

type Params = { mode?: string; date?: string; month?: string; filter?: string; emp?: string };

export default function AttendancePage(props: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={null}>
      <AttendanceContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function AttendanceContent({ searchParams }: { searchParams: Promise<Params> }) {
  const me = await getMe();
  if (!MANAGE_ROLES.includes(me.role)) redirect("/myhistory");
  const p = await searchParams;
  const today = todayBkk();
  const mode = p.mode === "month" ? "month" : "day";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(p.date ?? "") ? (p.date as string) : today;
  const month = /^\d{4}-\d{2}$/.test(p.month ?? "") ? (p.month as string) : (p.date ?? today).slice(0, 7);
  const filter = p.filter === "IN" || p.filter === "OUT" ? p.filter : "ALL";
  const dataMonth = mode === "month" ? month : date.slice(0, 7);
  const data = await loadMonth(me.companyId, dataMonth);

  const exportBtn = (
    <a className="pill soft" href={`/api/attendance/export?month=${dataMonth}`}>
      <Icon name="download" size={16} /> ส่งออก
    </a>
  );
  const seg = (
    <div className="seg">
      <Link href={`/attendance?mode=day&date=${date}`}
        style={segStyle(mode === "day")}>รายวัน</Link>
      <Link href={`/attendance?mode=month&month=${month}`}
        style={segStyle(mode === "month")}>รายเดือน</Link>
    </div>
  );

  // Month detail for one employee (opened from the monthly table).
  const detailEmp = p.emp ? data.employees.find((e) => e.id === p.emp) : null;
  if (mode === "month" && detailEmp) {
    return (
      <>
        <PageBar title={detailEmp.full_name} back={`/attendance?mode=month&month=${month}`} />
        <div className="flex flex-col gap-3 px-3.5 pt-2">
          <div className="card">
            <div className="navrow" style={{ margin: 0 }}>
              <Link className="iconbtn" href={`/attendance?mode=month&month=${shiftMonth(month, -1)}&emp=${detailEmp.id}`}><Icon name="back" size={18} /></Link>
              <b>{thMonth(month)}</b>
              <Link className="iconbtn" href={`/attendance?mode=month&month=${shiftMonth(month, 1)}&emp=${detailEmp.id}`}><Icon name="right" size={18} /></Link>
            </div>
          </div>
          <MonthBody data={data} emp={detailEmp} />
        </div>
      </>
    );
  }

  if (mode === "month") {
    const list = data.employees.filter((e) => !e.start_date || e.start_date <= `${month}-31`);
    return (
      <>
        <PageBar title="ประวัติการลงเวลา" right={exportBtn} />
        <div className="flex flex-col gap-3 px-3.5 pt-2">
          <div className="card">
            {seg}
            <div className="navrow">
              <Link className="iconbtn" href={`/attendance?mode=month&month=${shiftMonth(month, -1)}`}><Icon name="back" size={18} /></Link>
              <b>{thMonth(month)}</b>
              <Link className="iconbtn" href={`/attendance?mode=month&month=${shiftMonth(month, 1)}`}><Icon name="right" size={18} /></Link>
            </div>
            <div className="muted">แตะชื่อพนักงานเพื่อดูรายวันของเดือนนั้น</div>
          </div>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>พนักงาน</th><th className="num">มา</th><th className="num">สาย</th><th className="num">ขาด</th><th className="num">ลา</th><th className="num">ชม.รวม</th></tr></thead>
              <tbody>
                {list.map((e) => {
                  const m = data.monthSummary(e);
                  return (
                    <tr key={e.id}>
                      <td>
                        <Link href={`/attendance?mode=month&month=${month}&emp=${e.id}`}>{e.full_name}</Link>
                        <div className="muted">{e.emp_no}{e.status !== "active" ? " · ออกจากงาน" : ""}</div>
                      </td>
                      <td className="num">{m.present + m.late}</td><td className="num">{m.late}</td>
                      <td className="num">{m.absent}</td><td className="num">{m.leave}</td><td className="num">{fmtHours(m.hours)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  }

  const logs = await getSql()`
    select e.full_name, e.emp_no, e.shift_id::text as shift_id, l.direction,
           to_char(l.scanned_at at time zone 'Asia/Bangkok', 'HH24:MI') as t
    from attendance_logs l join employees e on e.id = l.employee_id
    where l.company_id = ${me.companyId}
      and not exists (select 1 from app_users u where u.id = e.user_id and u.role in ('owner', 'admin'))
      and (l.scanned_at at time zone 'Asia/Bangkok')::date = ${date}::date
      and (${filter} = 'ALL' or l.direction = ${filter})
    order by l.scanned_at desc`;
  const shiftCfg = await loadShifts(me.companyId);
  const dayRows = data.employees.filter((e) => data.statusOf(e, date) !== "na");
  const fq = (f: string) => `/attendance?mode=day&date=${date}&filter=${f}`;

  return (
    <>
      <PageBar title="ประวัติการลงเวลา" right={exportBtn} />
      <div className="flex flex-col gap-3 px-3.5 pt-2">
        <div className="card">
          {seg}
          <div className="navrow">
            <Link className="iconbtn" href={`/attendance?mode=day&date=${shiftDay(date, -1)}`}><Icon name="back" size={18} /></Link>
            <b>{thDate(date)}</b>
            <Link className="iconbtn" href={`/attendance?mode=day&date=${shiftDay(date, 1)}`}><Icon name="right" size={18} /></Link>
          </div>
        </div>
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>พนักงาน</th><th>เข้า</th><th>ออก</th><th className="num">ชม.</th><th>สถานะ</th></tr></thead>
            <tbody>
              {dayRows.map((e) => {
                const st = data.statusOf(e, date);
                const sm = data.summary(e, date);
                return (
                  <tr key={e.id}>
                    <td>{e.full_name}</td><td>{sm.inT}</td><td>{sm.outT}</td>
                    <td className="num">{sm.hours ? fmtHours(sm.hours) : "—"}</td>
                    <td><span className={`chip ${ST[st].cls}`}>{ST[st].label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="cardhead" style={{ margin: "4px 2px 0" }}><h3>รายการเข้า-ออก</h3></div>
        <div className="filters">
          {[["ALL", "ทั้งหมด"], ["IN", "เข้า (IN)"], ["OUT", "ออก (OUT)"]].map(([k, l]) => (
            <Link key={k} href={fq(k)} className={`fchip ${filter === k ? "on" : ""}`}>{l}</Link>
          ))}
        </div>
        <div className="card">
          {logs.length === 0 && <div className="empty"><div className="ei"><Icon name="list" size={24} /></div>ไม่มีรายการในวันนี้</div>}
          {(logs as Record<string, any>[]).map((l, i) => (
            <div key={i} className="row static">
              <div className="grow">
                <span className="t">{String(l.t)} · {String(l.full_name)}</span>
                <span className="s">{String(l.emp_no)}{l.direction === "IN" && String(l.t) > lateAfterFor(shiftCfg, l.shift_id) ? " · มาสาย" : ""}</span>
              </div>
              <span className={`chip ${l.direction === "IN" ? "in" : "out"}`}>{l.direction === "IN" ? "เข้า IN" : "ออก OUT"}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function segStyle(on: boolean): React.CSSProperties {
  return {
    flex: 1, height: 34, display: "grid", placeItems: "center", borderRadius: 11, fontSize: 13, fontWeight: 600,
    background: on ? "var(--card)" : "transparent", color: on ? "var(--brand)" : "var(--muted)",
    boxShadow: on ? "var(--shadow)" : undefined,
  };
}
