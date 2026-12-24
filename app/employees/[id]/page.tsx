import PageBar from "@/components/PageBar";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, ADMIN_ROLES, MANAGE_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";
import { resignEmployee, setMemberRole, updateEmployee } from "@/app/actions";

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
    select id, emp_no, full_name, position, status, start_date, resigned_at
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
  const canSetRole = canEdit && memberRole !== null && memberRole !== "owner";
  const roleChoices = me.role === "owner" ? ["admin", "manager", "employee"] : ["manager", "employee"];
  // Show the current role even when this viewer cannot assign it, so the select never
  // silently defaults to another role and a save cannot change it by accident.
  const roleOptions = memberRole && !roleChoices.includes(memberRole) ? [memberRole, ...roleChoices] : roleChoices;
  const canSubmitRole = memberRole !== null && roleChoices.includes(memberRole) || memberRole === null;

  return (
    <main className="mx-auto flex max-w-[440px] flex-col gap-5 px-[14px] pb-6 pt-2">
      <PageBar title="รายละเอียดพนักงาน" back="/employees" />
      <div className="px-3.5 pt-2 flex flex-col gap-3">

      {error && ERRORS[error] && (
        <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[error]}</p>
      )}

      <p className="text-sm text-[var(--muted)]">
        สถานะ: {active ? "กำลังทำงาน" : "ลาออกแล้ว"}
        {emp.start_date && ` · เริ่มงาน ${String(emp.start_date).slice(0, 10)}`}
        {emp.resigned_at && ` · ลาออก ${String(emp.resigned_at).slice(0, 10)}`}
      </p>

      {canSetRole && (
        <form action={setMemberRole} className="flex flex-col gap-3 card p-4">
          <input type="hidden" name="employee_id" value={id} />
          <label className="text-sm">บทบาท (ปัจจุบัน: {memberRole && ROLE_OPTIONS[memberRole] ? ROLE_OPTIONS[memberRole] : memberRole})
            <select name="role" defaultValue={memberRole ?? "employee"}
              className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-2">
              {roleOptions.map((r) => (
                <option key={r} value={r} disabled={!roleChoices.includes(r)}>{ROLE_OPTIONS[r] ?? r}</option>
              ))}
            </select>
          </label>
          {canSubmitRole && (
            <button type="submit" className="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm text-white">เปลี่ยนบทบาท</button>
          )}
        </form>
      )}

      {active && canEdit && (
        <form action={updateEmployee} className="flex flex-col gap-3 card p-4">
          <input type="hidden" name="id" value={id} />
          <label className="text-sm">ชื่อ-นามสกุล
            <input name="full_name" defaultValue={String(emp.full_name)} required
              className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-2" />
          </label>
          <label className="text-sm">ตำแหน่ง
            <input name="position" defaultValue={emp.position ? String(emp.position) : ""}
              className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-2" />
          </label>
          <button type="submit" className="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm text-white">บันทึก</button>
        </form>
      )}

      {active && canEdit && (
        <form action={resignEmployee}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" className="w-full rounded-xl border border-[var(--danger)] px-4 py-2 text-sm text-[var(--danger)]">
            บันทึกการลาออก (ยกเลิกบัตรทั้งหมด)
          </button>
        </form>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">ประวัติพนักงาน</h2>
        {history.length === 0 && <p className="text-sm text-[var(--muted)]">ยังไม่มีประวัติ</p>}
        <ul className="flex flex-col gap-1 text-sm">
          {(history as Record<string, any>[]).map((h, i) => (
            <li key={i}>
              {String(h.event)} · {new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }).format(new Date(h.occurred_at))}
            </li>
          ))}
        </ul>
      </section>
    </div>
    </main>
  );
}
