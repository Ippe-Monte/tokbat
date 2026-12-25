import PageBar from "@/components/PageBar";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, ADMIN_ROLES, MANAGE_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { issueCard, resignEmployee, revokeCard, setEmployeeShift, setMemberRole, updateEmployee, updateEmployeePhoto } from "@/app/actions";
import CardPreview from "@/components/CardPreview";
import ImageUpload from "@/components/ImageUpload";
import Icon from "@/components/Icon";
import { thDate } from "@/lib/time";
import { loadShifts, effectiveShift, isOvernight } from "@/lib/shifts";

const ROLE_OPTIONS: Record<string, string> = { admin: "ผู้ดูแล", manager: "ผู้จัดการ", employee: "พนักงาน" };

const ERRORS: Record<string, string> = {
  name: "กรุณากรอกชื่อ-นามสกุล",
  not_found: "ไม่พบพนักงานที่ใช้งานอยู่",
  forbidden: "ไม่มีสิทธิ์ทำรายการนี้",
};

export default function EmployeeDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <EmployeeDetail params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function EmployeeDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const me = await getMe();
  if (!MANAGE_ROLES.includes(me.role)) redirect("/");
  const { id } = await params;
  const { error } = await searchParams;
  const sql = getSql();

  const emp = (await sql`
    select id, emp_no, full_name, position, status, start_date::text as start_date, resigned_at::text as resigned_at, shift_id::text as shift_id
    from employees where id = ${id} and company_id = ${me.companyId}`)[0] as Record<string, any> | undefined;
  if (!emp) redirect("/employees?error=not_found");

  const history = await sql`
    select event, occurred_at from employee_history
    where employee_id = ${id} order by occurred_at desc limit 50`;
  const canEdit = ADMIN_ROLES.includes(me.role);
  const active = emp.status === "active";
  const memberRows = await sql`
    select u.role from employees e join app_users u on u.id = e.user_id
    where e.id = ${id} and e.company_id = ${me.companyId}`;
  const memberRole = memberRows[0] ? String((memberRows[0] as Record<string, any>).role) : null;
  const isStaff = memberRole === "admin" || memberRole === "owner";
  const canSetRole = canEdit && memberRole !== null && memberRole !== "owner";
  const roleChoices = me.role === "owner" ? ["admin", "manager", "employee"] : ["manager", "employee"];
  // Show the current role even when this viewer cannot assign it, so the select never
  // silently defaults to another role and a save cannot change it by accident.
  const roleOptions = memberRole && !roleChoices.includes(memberRole) ? [memberRole, ...roleChoices] : roleChoices;
  const canSubmitRole = memberRole !== null && roleChoices.includes(memberRole) || memberRole === null;

  const shiftCfg = await loadShifts(me.companyId);
  const curShift = effectiveShift(shiftCfg, emp.shift_id);
  const assets = (await sql`
    select co.logo_url, co.card_logo_pos, co.card_logo_size, coalesce(e.photo_url, u.photo_url) as photo_url from employees e
    join companies co on co.id = e.company_id
    left join app_users u on u.id = e.user_id
    where e.id = ${id}`)[0] as Record<string, any> | undefined;
  const card = (await sql`
    select id, qr_token from employee_cards
    where employee_id = ${id} and revoked_at is null order by issued_at desc limit 1`)[0] as Record<string, any> | undefined;
  const EVENTS: Record<string, string> = { joined: "เข้าร่วม", updated: "แก้ไขข้อมูล", resigned: "ออกจากงาน", card_issued: "ออกบัตร", card_revoked: "ยกเลิกบัตร" };
  const month = new Date().toISOString().slice(0, 7);

  return (
    <>
      <PageBar title="รายละเอียดพนักงาน" back="/employees" />
      <div className="flex flex-col gap-3 px-3.5 pt-2">
        {error && ERRORS[error] && (
          <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[error]}</p>
        )}

        {!isStaff && (
        <div className="card" style={{ padding: "18px 14px" }}>
          <CardPreview logoPos={String(assets?.card_logo_pos)} logoSize={String(assets?.card_logo_size)} logo={assets?.logo_url ? String(assets.logo_url) : null} photo={assets?.photo_url ? String(assets.photo_url) : null} company={me.companyName} name={String(emp.full_name)} empNo={String(emp.emp_no)}
            position={emp.position ? String(emp.position) : null} token={card && active ? String(card.qr_token) : null} />
        </div>
        )}

        <div className="card">
          <h3>ข้อมูลพนักงาน</h3>
          <div className="row static"><div className="grow"><span className="s">{isStaff ? "สถานะ" : "เลขที่พนักงาน"}</span><span className="t">{isStaff ? "ผู้ดูแล (ไม่มีบัตร ไม่นับเป็นพนักงาน)" : String(emp.emp_no)}</span></div>
            {active ? <span className="chip in">ใช้งาน</span> : <span className="chip off">ออกจากงานแล้ว</span>}</div>
          <div className="row static"><div className="grow"><span className="s">ชื่อ-นามสกุล</span><span className="t">{String(emp.full_name)}</span></div></div>
          <div className="row static"><div className="grow"><span className="s">ตำแหน่ง</span><span className="t">{emp.position ? String(emp.position) : "—"}</span></div></div>
          {emp.start_date && <div className="row static"><div className="grow"><span className="s">วันเริ่มงาน</span><span className="t">{thDate(String(emp.start_date))}</span></div></div>}
          {emp.resigned_at && <div className="row static"><div className="grow"><span className="s">วันที่ออกจากงาน</span><span className="t">{thDate(String(emp.resigned_at))}</span></div></div>}
        </div>

        {active && !isStaff && (
          <div className="card">
            {card ? (
              <>
                {canEdit && (
                  <a className="btn" href={`/api/cards/${card.id}/png`}><Icon name="download" size={18} /> ดาวน์โหลดบัตร (PNG)</a>
                )}
                <form action={revokeCard}>
                  <input type="hidden" name="id" value={String(card.id)} />
                  <button type="submit" className="btn ghost">ยกเลิกบัตร</button>
                </form>
              </>
            ) : (
              <form action={issueCard}>
                <input type="hidden" name="employee_id" value={id} />
                <button type="submit" className="btn">ออกบัตรพนักงาน</button>
              </form>
            )}
          </div>
        )}

        <div className="card"><Link className="btn ghost" href={`/attendance?mode=month&month=${month}&emp=${id}`}><Icon name="list" size={18} /> ดูประวัติการลงเวลารายเดือน</Link></div>
        <div className="card"><Link className="btn ghost" href={`/calendar?mode=emp&emp=${id}`}><Icon name="cal" size={18} /> ดูปฏิทินการทำงาน</Link></div>

        {canSetRole && (
          <details key={`role-${memberRole}`} className="card">
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>บทบาท: {memberRole && ROLE_OPTIONS[memberRole] ? ROLE_OPTIONS[memberRole] : memberRole} · แก้ไข</summary>
          <form action={setMemberRole} style={{ marginTop: 10 }}>
            <input type="hidden" name="employee_id" value={id} />
            <label className="lbl2">เลือกบทบาทใหม่</label>
            <select name="role" defaultValue={memberRole ?? "employee"} className="inp">
              {roleOptions.map((r) => (
                <option key={r} value={r} disabled={!roleChoices.includes(r)}>{ROLE_OPTIONS[r] ?? r}</option>
              ))}
            </select>
            {canSubmitRole && <button type="submit" className="btn">เปลี่ยนบทบาท</button>}
          </form>
          </details>
        )}

        {active && canEdit && (
          <details key={`shift-${emp.shift_id ?? "co"}`} className="card">
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>
              กะทำงาน: {curShift.name} · {curShift.start}–{curShift.end}{isOvernight(curShift.start, curShift.end) ? " (ข้ามคืน)" : ""} · แก้ไข
            </summary>
            <form action={setEmployeeShift} style={{ marginTop: 10 }}>
              <input type="hidden" name="employee_id" value={id} />
              <label className="lbl2">เลือกกะ</label>
              <select name="shift_id" defaultValue={emp.shift_id ?? ""} className="inp">
                <option value="">ตามเวลาบริษัท ({shiftCfg.company.start}–{shiftCfg.company.end})</option>
                {shiftCfg.shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.start}–{s.end})</option>)}
              </select>
              <button type="submit" className="btn" style={{ marginTop: 8 }}>บันทึกกะ</button>
            </form>
          </details>
        )}

        {canEdit && (
          <details key={String(assets?.photo_url ?? "").length} className="card">
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>แก้ไขรูปพนักงาน (แสดงบนบัตร)</summary>
            <div style={{ marginTop: 10 }}>
              <ImageUpload action={updateEmployeePhoto.bind(null, String(emp.id))} current={assets?.photo_url ? String(assets.photo_url) : null} kind="photo" label="รูปพนักงาน" />
            </div>
          </details>
        )}

        {active && canEdit && (
          <details key={`info-${emp.full_name}-${emp.position ?? ""}`} className="card">
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>แก้ไขข้อมูล (ชื่อ-ตำแหน่ง)</summary>
          <form action={updateEmployee} style={{ marginTop: 10 }}>
            <input type="hidden" name="id" value={id} />
            <label className="lbl2">ชื่อ-นามสกุล</label>
            <input name="full_name" defaultValue={String(emp.full_name)} required className="inp" />
            <label className="lbl2">ตำแหน่ง</label>
            <input name="position" defaultValue={emp.position ? String(emp.position) : ""} className="inp" />
            <button type="submit" className="btn">บันทึก</button>
          </form>
          </details>
        )}

        <div className="card">
          <div className="cardhead"><h3>ประวัติพนักงาน</h3></div>
          {history.length === 0 && <div className="empty"><div className="ei"><Icon name="list" size={24} /></div>ยังไม่มีประวัติ</div>}
          {(history as Record<string, any>[]).map((h, i) => (
            <div key={i} className="row static" style={{ alignItems: "flex-start" }}>
              <div className="grow"><span className="t">{new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }).format(new Date(h.occurred_at))}</span></div>
              <span className="chip brand">{EVENTS[String(h.event)] ?? String(h.event)}</span>
            </div>
          ))}
        </div>

        {active && canEdit && (
          <form action={resignEmployee} className="card">
            <input type="hidden" name="id" value={id} />
            <button type="submit" className="btn danger"><Icon name="exit" size={18} /> บันทึกการออกจากงาน</button>
            <div className="muted" style={{ marginTop: 8 }}>ประวัติและการลงเวลาเดิมจะถูกเก็บไว้ทั้งหมด (บัตรทั้งหมดจะถูกยกเลิก)</div>
          </form>
        )}
      </div>
    </>
  );
}
