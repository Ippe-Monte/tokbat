import { Suspense } from "react";
import Link from "next/link";
import { getMe, ADMIN_ROLES, MANAGE_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { addHoliday, deleteHoliday, setWeekday, setDayType, setEmpWeekday } from "@/app/actions";
import { daysInMonth, shiftMonth, thDate, thMonth, todayBkk, weekdayOf } from "@/lib/time";
import { loadMonth, ST, type DayStatus } from "@/lib/status";
import PageBar from "@/components/PageBar";
import Icon from "@/components/Icon";

const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const ERRORS: Record<string, string> = {
  forbidden: "ไม่มีสิทธิ์ทำรายการนี้",
  holiday: "กรุณากรอกวันและชื่อวันหยุด",
};

type Params = { month?: string; day?: string; mode?: string; emp?: string; error?: string };

export default function CalendarPage(props: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={null}>
      <CalendarContent searchParams={props.searchParams} />
    </Suspense>
  );
}

function Chip({ st }: { st: DayStatus }) {
  return <span className={`chip ${ST[st].cls}`}>{ST[st].label}</span>;
}

async function CalendarContent({ searchParams }: { searchParams: Promise<Params> }) {
  const me = await getMe();
  const params = await searchParams;
  const today = todayBkk();
  const month = /^\d{4}-\d{2}$/.test(params.month ?? "") ? (params.month as string) : today.slice(0, 7);
  const days = daysInMonth(month);
  const day = days.includes(params.day ?? "") ? (params.day as string) : null;
  const manager = MANAGE_ROLES.includes(me.role);
  const isAdmin = ADMIN_ROLES.includes(me.role);

  const data = await loadMonth(me.companyId, month);
  const myEmp = data.employees.find((e) => e.user_id === me.userId) ?? null;
  const active = data.employees.filter((e) => e.status === "active");

  // manager: all | emp ; employee: me | co
  const mode = manager ? (params.mode === "emp" ? "emp" : "all") : (params.mode === "co" ? "co" : "me");
  const picked = mode === "emp" ? (data.employees.find((e) => e.id === params.emp) ?? active[0] ?? null) : null;
  const subject = mode === "me" ? myEmp : picked;

  const q = (over: Record<string, string | undefined>) => {
    const base: Record<string, string | undefined> = { month, mode, emp: picked?.id, day: day ?? undefined, ...over };
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(base)) if (v) sp.set(k, v);
    return `/calendar?${sp.toString()}`;
  };

  const segItems = manager
    ? [["all", "ภาพรวม"], ["emp", "รายบุคคล"]]
    : [["me", "ของฉัน"], ["co", "ทุกคนพร้อมกัน"]];
  const seg = (
    <div className="seg">
      {segItems.map(([k, l]) => (
        <Link key={k} href={q({ mode: k, day: undefined })} className={mode === k ? "on" : ""}
          style={{ flex: 1, height: 34, display: "grid", placeItems: "center", borderRadius: 11, fontSize: 13, fontWeight: 600,
            background: mode === k ? "var(--card)" : "transparent", color: mode === k ? "var(--brand)" : "var(--muted)",
            boxShadow: mode === k ? "var(--shadow)" : undefined }}>
          {l}
        </Link>
      ))}
    </div>
  );
  const nav = (
    <div className="navrow">
      <Link className="iconbtn" href={q({ month: shiftMonth(month, -1), day: undefined })} aria-label="เดือนก่อน"><Icon name="back" size={18} /></Link>
      <b>{thMonth(month)}</b>
      <Link className="iconbtn" href={q({ month: shiftMonth(month, 1), day: undefined })} aria-label="เดือนถัดไป"><Icon name="right" size={18} /></Link>
    </div>
  );

  const first = weekdayOf(days[0]);
  const grid = (cell: (ymd: string, d: number) => React.ReactNode) => (
    <>
      <div className="dow">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="calgrid" style={{ marginTop: 5 }}>
        {Array.from({ length: first }, (_, i) => <span key={`b${i}`} className="cell blank" />)}
        {days.map((ymd, i) => cell(ymd, i + 1))}
      </div>
    </>
  );

  const overview = mode === "all" || mode === "co";
  const teamGrid = grid((ymd, d) => {
    const c = data.counts(ymd);
    const cls = ymd > today ? "st-wait" : c.work === 0 ? "st-off" : c.absent > 0 ? "st-absent" : "st-present";
    const lab = c.work === 0 ? (c.leave ? "ลา" : "หยุด") : `${c.here}/${c.work}`;
    return (
      <Link key={ymd} href={q({ day: ymd })} className={`cell ${cls} ${ymd === today ? "today" : ""} ${ymd === day ? "sel" : ""}`}>
        {d}<small>{lab}</small>
      </Link>
    );
  });
  const personGrid = subject
    ? grid((ymd, d) => {
        const st = data.statusOf(subject, ymd);
        return (
          <Link key={ymd} href={q({ day: ymd })} className={`cell st-${st} ${ymd === today ? "today" : ""} ${ymd === day ? "sel" : ""}`}>
            {d}<small>{st === "na" ? "" : ST[st].label}</small>
          </Link>
        );
      })
    : null;

  const legendPerson = (
    <div className="legend">
      <span><i style={{ background: "var(--ok-soft)" }} />มา</span>
      <span><i style={{ background: "var(--warn-soft)" }} />สาย</span>
      <span><i style={{ background: "var(--danger-soft)" }} />ขาด</span>
      <span><i style={{ background: "var(--brand-soft)" }} />ลา</span>
      <span><i style={{ background: "var(--gray-soft)" }} />หยุด</span>
    </div>
  );
  const legendTeam = (
    <div className="legend">
      <span><i style={{ background: "var(--ok-soft)" }} />มาครบ</span>
      <span><i style={{ background: "var(--danger-soft)" }} />มีขาดงาน</span>
      <span><i style={{ background: "var(--gray-soft)" }} />วันหยุด</span>
      <span><i style={{ background: "var(--brand-soft)" }} />ลา</span>
    </div>
  );

  const holiday = day ? data.holidays.get(day) : undefined;
  const title = mode === "emp" ? "ปฏิทินรายบุคคล" : mode === "co" ? "ปฏิทินทีมงาน" : "ปฏิทินการทำงาน";

  return (
    <>
      <PageBar title={title} />
      <div className="flex flex-col gap-3 px-3.5 pt-2">
        {params.error && ERRORS[params.error] && (
          <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[params.error]}</p>
        )}

        <section className="card">
          {seg}
          {mode === "emp" && (
            <details key={picked?.id ?? "none"} style={{ marginBottom: 6 }}>
              <summary className="row" style={{ listStyle: "none", cursor: "pointer", borderBottom: 0, paddingTop: 4 }}>
                <span className="chipbox"><Icon name="user" size={20} /></span>
                <span className="grow">
                  <span className="t">{picked ? picked.full_name : "ยังไม่มีพนักงาน"}</span>
                  {picked && <span className="s">{picked.emp_no}{picked.position ? ` · ${picked.position}` : ""}</span>}
                </span>
                <Icon name="right" size={18} />
              </summary>
              {active.map((e) => (
                <Link key={e.id} href={q({ emp: e.id, day: undefined })} className="row">
                  <span className="grow"><span className="t">{e.full_name}</span><span className="s">{e.emp_no}</span></span>
                </Link>
              ))}
            </details>
          )}
          {mode === "me" && !myEmp && (
            <div className="empty"><div className="ei"><Icon name="cal" size={24} /></div>บัญชีนี้ยังไม่ได้เป็นพนักงานในระบบ</div>
          )}
          {nav}
          {overview ? teamGrid : mode === "me" && !myEmp ? null : personGrid}
          {overview ? legendTeam : legendPerson}
          <div className="muted" style={{ marginTop: 8 }}>
            {overview
              ? manager
                ? "ตัวเลขในช่อง = มาแล้ว/วันทำงานทั้งหมด · แตะวันเพื่อดูรายคน"
                : "ตัวเลขในช่อง = มาแล้ว/วันทำงานทั้งหมด · แตะวันเพื่อดูสถานะของทุกคนในวันนั้น (ไม่แสดงเวลาเข้า-ออก)"
              : manager && mode === "emp"
                ? "แตะวันเพื่อกำหนดวันทำงาน วันหยุด หรือวันลา"
                : "ดูได้อย่างเดียว การเปลี่ยนวันทำงานทำโดยผู้จัดการหรือผู้ดูแล"}
          </div>
        </section>

        {manager && mode === "emp" && picked && (
          <section className="card">
            <h3>วันหยุดประจำสัปดาห์ของ {picked.full_name}</h3>
            <div className="wkrow">
              {DOW.map((label, wd) => (
                <form key={wd} action={setEmpWeekday}>
                  <input type="hidden" name="employee_id" value={picked.id} />
                  <input type="hidden" name="month" value={month} />
                  <input type="hidden" name="weekday" value={wd} />
                  <button type="submit" className={data.empWorkday(picked, wd) ? "on" : ""}>{label}</button>
                </form>
              ))}
            </div>
            <div className="muted" style={{ marginTop: 4 }}>
              {picked.off_dows
                ? "ใช้วันหยุดเฉพาะคนนี้ (สีฟ้า = วันทำงาน, สีขาว = วันหยุด)"
                : "ตามวันทำงานของบริษัท · แตะวันเพื่อกำหนดวันหยุดเฉพาะคนนี้"}
            </div>
            {picked.off_dows && (
              <form action={setEmpWeekday} style={{ marginTop: 8 }}>
                <input type="hidden" name="employee_id" value={picked.id} />
                <input type="hidden" name="month" value={month} />
                <button type="submit" name="reset" value="1" className="btn ghost">กลับไปใช้ตามบริษัท</button>
              </form>
            )}
            <div className="muted" style={{ marginTop: 8 }}>
              วันที่ต้องมาช่วยงานนอกตาราง ให้แตะวันนั้นในปฏิทินแล้วเลือก "วันทำงาน"
            </div>
          </section>
        )}

        {day && (
          <section className="card">
            <h3>{thDate(day)}</h3>
            {holiday && <div className="chip brand" style={{ margin: "6px 0" }}>วันหยุดบริษัท: {holiday}</div>}
            {overview ? (
              (() => {
                const list = data.employees.filter((e) => data.statusOf(e, day) !== "na");
                if (list.length === 0) return <div className="empty"><div className="ei"><Icon name="cal" size={24} /></div>ไม่มีพนักงานในวันนี้</div>;
                return list.map((e) => {
                  const sm = data.summary(e, day);
                  return (
                    <div key={e.id} className="row static">
                      <span className="grow">
                        <span className="t">{e.full_name}</span>
                        <span className="s">
                          {manager ? `${sm.inT} – ${sm.outT}${sm.hours ? ` · ${sm.hours.toFixed(1)} ชม.` : ""}` : e.position ?? ""}
                        </span>
                      </span>
                      <Chip st={data.statusOf(e, day)} />
                    </div>
                  );
                });
              })()
            ) : subject ? (
              <>
                <div style={{ margin: "10px 0" }}>
                  <Chip st={data.statusOf(subject, day)} />{" "}
                  <span className="muted" style={{ marginLeft: 6 }}>
                    {data.summary(subject, day).inT} – {data.summary(subject, day).outT}
                  </span>
                </div>
                {manager && mode === "emp" && (
                  <>
                    <label className="lbl2">กำหนดประเภทวันนี้ของพนักงาน</label>
                    <div className="filters" style={{ flexWrap: "wrap" }}>
                      {[["work", "วันทำงาน"], ["off", "วันหยุด"], ["leave", "วันลา"], ["", "ล้างค่า"]].map(([v, l]) => (
                        <form key={v || "clear"} action={setDayType}>
                          <input type="hidden" name="employee_id" value={subject.id} />
                          <input type="hidden" name="day" value={day} />
                          <input type="hidden" name="type" value={v} />
                          <button type="submit" className={`fchip ${data.dayTypes.get(`${subject.id}|${day}`) === v && v ? "on" : ""}`}>{l}</button>
                        </form>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : null}
            <Link href={q({ day: undefined })} className="btn ghost">ปิด</Link>
          </section>
        )}

        {isAdmin && (
          <details className="card">
            <summary className="row" style={{ listStyle: "none", cursor: "pointer", borderBottom: 0 }}>
              <span className="chipbox"><Icon name="gear" size={20} /></span>
              <span className="grow"><span className="t">ตั้งค่าวันทำงานและวันหยุดบริษัท</span></span>
              <Icon name="right" size={18} />
            </summary>
            <h3 style={{ marginTop: 10 }}>วันทำงานประจำสัปดาห์</h3>
            <div className="wkrow">
              {DOW.map((label, wd) => {
                const on = data.isWorkday(wd);
                return (
                  <form key={wd} action={setWeekday}>
                    <input type="hidden" name="weekday" value={wd} />
                    <input type="hidden" name="is_workday" value={String(!on)} />
                    <button type="submit" className={on ? "on" : ""}>{label}</button>
                  </form>
                );
              })}
            </div>
            <h3 style={{ marginTop: 14 }}>วันหยุดบริษัท</h3>
            <form action={addHoliday} className="flex flex-col gap-2">
              <input type="date" name="day" required className="inp" />
              <input name="name" placeholder="ชื่อวันหยุด" required className="inp" />
              <button type="submit" className="btn">เพิ่มวันหยุด</button>
            </form>
            <HolidayList companyId={me.companyId} />
          </details>
        )}
      </div>
    </>
  );
}

async function HolidayList({ companyId }: { companyId: string }) {
  const rows = await getSql()`
    select id, day::text as day, name from holidays
    where company_id = ${companyId} and day >= current_date - 30 order by day`;
  return (
    <div style={{ marginTop: 8 }}>
      {(rows as Record<string, any>[]).map((h) => (
        <div key={String(h.id)} className="row static">
          <span className="grow"><span className="t">{String(h.name)}</span><span className="s">{thDate(String(h.day))}</span></span>
          <form action={deleteHoliday}>
            <input type="hidden" name="id" value={String(h.id)} />
            <button type="submit" className="pill" style={{ color: "var(--danger)" }}>ลบ</button>
          </form>
        </div>
      ))}
    </div>
  );
}
