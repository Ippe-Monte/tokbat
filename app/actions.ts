"use server";

import { randomBytes, randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import { loadShifts, lateAfterFor } from "@/lib/shifts";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user.id;
}

export async function finishOnboarding() {
  const userId = await requireUserId();
  await getSql()`
    update app_users set onboarded_at = coalesce(onboarded_at, now())
    where id = ${userId}`;
}

export async function createCompany(formData: FormData) {
  const userId = await requireUserId();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/settings?error=name");
  const address = String(formData.get("address") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;

  const sql = getSql();
  const me = await sql`select company_id from app_users where id = ${userId}`;
  if (me[0]?.company_id) redirect("/settings?error=has_company");

  const [company] = await sql`
    insert into companies (name, address, phone)
    values (${name}, ${address}, ${phone})
    returning id`;
  await sql`
    update app_users set company_id = ${company.id}, role = 'owner'
    where id = ${userId}`;
  redirect("/");
}

export async function joinCompany(formData: FormData) {
  const userId = await requireUserId();
  const code = String(formData.get("code") ?? "").trim();
  if (!code) redirect("/settings?error=code");

  const sql = getSql();
  const me = await sql`select company_id from app_users where id = ${userId}`;
  if (me[0]?.company_id) redirect("/settings?error=has_company");

  const rows = await sql`
    select company_id, role from invite_codes
    where code = ${code}
      and revoked_at is null
      and (expires_at is null or expires_at > now())
    limit 1`;
  if (rows.length === 0) redirect("/settings?error=invalid");

  const [profile] = await sql`
    select coalesce(display_name, email, 'พนักงาน') as name from app_users where id = ${userId}`;
  const companyId = rows[0].company_id;

  // Every member gets an employee record with the next EMP number for the company.
  await sql`
    with new_employee as (
      insert into employees (company_id, emp_no, full_name, start_date, user_id)
      values (
        ${companyId},
        (select 'EMP' || lpad(coalesce((select min(g) from generate_series(1, (select coalesce(max(substring(emp_no from 4)::int), 0) + 1 from employees where company_id = ${companyId})) g
            where not exists (select 1 from employees x where x.company_id = ${companyId} and x.emp_no = 'EMP' || lpad(g::text, 3, '0'))), 1)::text, 3, '0')),
        ${profile.name}, current_date, ${userId}
      )
      returning id
    )
    update app_users set company_id = ${companyId}, role = 'employee'
    where id = ${userId}`;
  redirect("/");
}

async function requireMember() {
  const userId = await requireUserId();
  const rows = await getSql()`
    select company_id, role from app_users where id = ${userId}`;
  const me = rows[0];
  if (!me?.company_id) redirect("/settings");
  return { userId, companyId: me.company_id as string, role: me.role as string };
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

function randomInviteCode(): string {
  let out = "";
  for (let i = 0; i < 8; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return out;
}

// Owner may issue admin, manager and employee codes; admin may issue manager and employee codes.
function issuableRoles(role: string): string[] {
  if (role === "owner") return ["admin", "manager", "employee"];
  if (role === "admin") return ["manager", "employee"];
  return [];
}

export async function createInvite(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  const allowed = issuableRoles(role);
  if (allowed.length === 0) redirect("/settings?error=forbidden");

  // Invite codes never choose a role: everyone joins as employee and an owner/admin sets the role later.
  const requestedRole = "employee";
  const days = Number(formData.get("days") ?? 0);
  const expiresAt = days > 0 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;

  const sql = getSql();
  const [invite] = await sql`
    insert into invite_codes (company_id, code, role, created_by, expires_at)
    values (${companyId}, ${randomInviteCode()}, ${requestedRole}, ${userId}, ${expiresAt})
    returning id`;
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'invite.create', 'invite_code', ${String(invite.id)},
            ${JSON.stringify({ role: requestedRole, days })}::jsonb)`;
  revalidatePath("/settings");
}

export async function setMemberRole(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  const employeeId = String(formData.get("employee_id") ?? "");
  const newRole = String(formData.get("role") ?? "");
  const allowedTargets = issuableRoles(role);
  if (allowedTargets.length === 0 || !allowedTargets.includes(newRole)) {
    redirect(`/employees/${employeeId}?error=forbidden`);
  }

  const sql = getSql();
  const target = await sql`
    select u.id, u.role from employees e
    join app_users u on u.id = e.user_id
    where e.id = ${employeeId} and e.company_id = ${companyId}`;
  if (target.length === 0) redirect(`/employees/${employeeId}?error=not_found`);
  const targetUser = target[0] as Record<string, any>;
  if (String(targetUser.id) === userId || targetUser.role === "owner") {
    redirect(`/employees/${employeeId}?error=forbidden`);
  }

  await sql`update app_users set role = ${newRole} where id = ${String(targetUser.id)}`;
  if (newRole === "admin") {
    // Admins are not counted as workers: no employee number and no card.
    await sql`update employees set emp_no = null, updated_at = now() where id = ${employeeId}`;
    await sql`update employee_cards set revoked_at = now() where employee_id = ${employeeId} and revoked_at is null`;
  } else {
    // Back to a counted worker: take the lowest free number (a freed number such as EMP011 is reused).
    await sql`
      update employees set emp_no = (select 'EMP' || lpad(coalesce((select min(g) from generate_series(1, (select coalesce(max(substring(emp_no from 4)::int), 0) + 1 from employees where company_id = ${companyId})) g
            where not exists (select 1 from employees x where x.company_id = ${companyId} and x.emp_no = 'EMP' || lpad(g::text, 3, '0'))), 1)::text, 3, '0')), updated_at = now()
      where id = ${employeeId} and emp_no is null`;
  }
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'member.role', 'employee', ${employeeId},
            ${JSON.stringify({ from: targetUser.role, to: newRole })}::jsonb)`;
  revalidatePath(`/employees/${employeeId}`);
  revalidatePath("/settings");
}

export async function revokeInvite(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (issuableRoles(role).length === 0) redirect("/settings?error=forbidden");

  const id = String(formData.get("id") ?? "");
  const sql = getSql();
  const revoked = await sql`
    update invite_codes set revoked_at = now()
    where id = ${id} and company_id = ${companyId} and revoked_at is null
    returning id`;
  if (revoked.length > 0) {
    await sql`
      insert into audit_logs (company_id, actor_id, action, target_type, target_id)
      values (${companyId}, ${userId}, 'invite.revoke', 'invite_code', ${id})`;
  }
  revalidatePath("/settings");
}

function randomQrToken(): string {
  return randomBytes(16).toString("hex");
}

export async function issueCard(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (!["owner", "admin", "manager"].includes(role)) redirect("/employees?error=forbidden");

  const employeeId = String(formData.get("employee_id") ?? "");
  const sql = getSql();
  const [employee] = await sql`
    select e.id, e.emp_no from employees e
    left join app_users u on u.id = e.user_id
    where e.id = ${employeeId} and e.company_id = ${companyId} and e.status = 'active'
      and coalesce(u.role, 'employee') not in ('admin', 'owner')`;
  if (!employee) redirect("/employees?error=not_found");

  // Issuing a new card retires the previous active card for the employee.
  await sql`
    update employee_cards set revoked_at = now()
    where employee_id = ${employee.id} and revoked_at is null`;
  const [card] = await sql`
    insert into employee_cards (employee_id, qr_token, issued_by)
    values (${employee.id}, ${randomQrToken()}, ${userId})
    returning id`;
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'card.issue', 'employee_card', ${String(card.id)},
            ${JSON.stringify({ emp_no: employee.emp_no })}::jsonb)`;
  revalidatePath("/employees");
}

export async function revokeCard(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (!["owner", "admin", "manager"].includes(role)) redirect("/employees?error=forbidden");

  const id = String(formData.get("id") ?? "");
  const sql = getSql();
  const revoked = await sql`
    update employee_cards c set revoked_at = now()
    from employees e
    where c.id = ${id} and c.employee_id = e.id and e.company_id = ${companyId}
      and c.revoked_at is null
    returning c.id`;
  if (revoked.length > 0) {
    await sql`
      insert into audit_logs (company_id, actor_id, action, target_type, target_id)
      values (${companyId}, ${userId}, 'card.revoke', 'employee_card', ${id})`;
  }
  revalidatePath("/employees");
}

// ---- Attendance (kiosk) ----
export type ScanResult =
  | { ok: true; name: string; empNo: string; direction: "IN" | "OUT"; late: boolean }
  | { ok: false; reason: "invalid" | "debounce" | "forbidden"; waitSeconds?: number }
  | { ok: false; reason: "duplicate"; direction: "IN" | "OUT" };

const DEBOUNCE_MS = 3 * 60 * 1000;

export async function recordScan(token: string, mode: "IN" | "OUT" = "IN"): Promise<ScanResult> {
  const { userId, companyId, role } = await requireMember();
  if (!["owner", "admin", "manager"].includes(role)) return { ok: false, reason: "forbidden" };

  const sql = getSql();
  const found = (await sql`
    select e.id, e.emp_no, e.full_name, e.shift_id::text as shift_id
    from employee_cards c join employees e on e.id = c.employee_id
    where c.qr_token = ${token} and c.revoked_at is null
      and e.company_id = ${companyId} and e.status = 'active'
    limit 1`)[0];
  if (!found) return { ok: false, reason: "invalid" };

  const last = (await sql`
    select direction, scanned_at,
           (scanned_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date as today
    from attendance_logs where employee_id = ${found.id}
    order by scanned_at desc limit 1`)[0];

  if (last) {
    const ago = Date.now() - new Date(last.scanned_at).getTime();
    if (ago < DEBOUNCE_MS) {
      return { ok: false, reason: "debounce", waitSeconds: Math.ceil((DEBOUNCE_MS - ago) / 1000) };
    }
  }
  // The kiosk mode decides the direction; the same direction twice in a row on the same day is refused.
  const direction: "IN" | "OUT" = mode === "OUT" ? "OUT" : "IN";
  if (last?.today && last.direction === direction) {
    return { ok: false, reason: "duplicate", direction };
  }
  const now = new Date();
  await sql`
    insert into attendance_logs (company_id, employee_id, direction, scanned_at, recorded_by)
    values (${companyId}, ${found.id}, ${direction}, ${now.toISOString()}, ${userId})`;

  const hm = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(now);
  return {
    ok: true,
    name: String(found.full_name),
    empNo: String(found.emp_no),
    direction,
    late: direction === "IN" && hm > lateAfterFor(await loadShifts(companyId), found.shift_id as string | null),
  };
}

// ---- Employees ----
export async function updateEmployee(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (!["owner", "admin"].includes(role)) redirect("/employees?error=forbidden");
  const id = String(formData.get("id") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const position = String(formData.get("position") ?? "").trim() || null;
  if (!fullName) redirect(`/employees/${id}?error=name`);

  const sql = getSql();
  const updated = await sql`
    update employees set full_name = ${fullName}, position = ${position}, updated_at = now()
    where id = ${id} and company_id = ${companyId} and status = 'active'
    returning id`;
  if (updated.length === 0) redirect(`/employees/${id}?error=not_found`);
  await sql`
    insert into employee_history (employee_id, event, detail)
    values (${id}, 'updated', ${JSON.stringify({ full_name: fullName, position })}::jsonb)`;
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'employee.update', 'employee', ${id},
            ${JSON.stringify({ full_name: fullName, position })}::jsonb)`;
  revalidatePath(`/employees/${id}`);
  revalidatePath("/employees");
}

export async function resignEmployee(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (!["owner", "admin"].includes(role)) redirect("/employees?error=forbidden");
  const id = String(formData.get("id") ?? "");

  const sql = getSql();
  const done = await sql`
    update employees set status = 'resigned', resigned_at = current_date, updated_at = now()
    where id = ${id} and company_id = ${companyId} and status = 'active'
    returning id`;
  if (done.length === 0) redirect(`/employees/${id}?error=not_found`);
  await sql`
    update employee_cards set revoked_at = now()
    where employee_id = ${id} and revoked_at is null`;
  await sql`
    insert into employee_history (employee_id, event, detail)
    values (${id}, 'resigned', '{}'::jsonb)`;
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id)
    values (${companyId}, ${userId}, 'employee.resign', 'employee', ${id})`;
  revalidatePath(`/employees/${id}`);
  revalidatePath("/employees");
}

// ---- Calendar: holidays and weekly workdays ----
export async function addHoliday(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (!["owner", "admin"].includes(role)) redirect("/calendar?error=forbidden");
  const day = String(formData.get("day") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!day || !name) redirect("/calendar?error=holiday");
  await getSql()`
    insert into holidays (company_id, day, name) values (${companyId}, ${day}, ${name})
    on conflict (company_id, day) do update set name = excluded.name`;
  await getSql()`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'holiday.add', 'holiday', ${day},
            ${JSON.stringify({ name })}::jsonb)`;
  revalidatePath("/calendar");
}

export async function deleteHoliday(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (!["owner", "admin"].includes(role)) redirect("/calendar?error=forbidden");
  const id = String(formData.get("id") ?? "");
  const removed = await getSql()`
    delete from holidays where id = ${id} and company_id = ${companyId} returning day`;
  if (removed.length > 0) {
    await getSql()`
      insert into audit_logs (company_id, actor_id, action, target_type, target_id)
      values (${companyId}, ${userId}, 'holiday.delete', 'holiday', ${String(removed[0].day)})`;
  }
  revalidatePath("/calendar");
}

export async function setWeekday(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (!["owner", "admin"].includes(role)) redirect("/calendar?error=forbidden");
  const weekday = Number(formData.get("weekday"));
  const isWorkday = String(formData.get("is_workday")) === "true";
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) redirect("/calendar?error=forbidden");
  await getSql()`
    insert into company_weekly_schedule (company_id, weekday, is_workday)
    values (${companyId}, ${weekday}, ${isWorkday})
    on conflict (company_id, weekday) do update set is_workday = excluded.is_workday`;
  await getSql()`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'schedule.update', 'weekday', ${String(weekday)},
            ${JSON.stringify({ is_workday: isWorkday })}::jsonb)`;
  revalidatePath("/calendar");
}

// ---- Role preview (owner and admin only) ----
export async function setViewRole(formData: FormData) {
  const { role } = await requireMember();
  if (!["owner", "admin"].includes(role)) return;
  const { cookies } = await import("next/headers");
  const { VIEW_COOKIE, PREVIEW_ROLES } = await import("@/lib/role");
  const value = String(formData.get("view") ?? "");
  const store = await cookies();
  if (PREVIEW_ROLES.includes(value)) {
    store.set(VIEW_COOKIE, value, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
    });
  } else {
    store.delete(VIEW_COOKIE);
  }
  revalidatePath("/", "layout");
}

export async function resetOnboarding() {
  const userId = await requireUserId();
  await getSql()`update app_users set onboarded_at = null where id = ${userId}`;
  revalidatePath("/", "layout");
}

export async function updateCompany(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (role !== "owner") redirect("/settings?error=forbidden");
  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;
  if (!name) redirect("/settings?error=name");

  const sql = getSql();
  await sql`
    update companies set name = ${name}, address = ${address}, phone = ${phone}, updated_at = now()
    where id = ${companyId}`;
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'company.update', 'company', ${String(companyId)},
            ${JSON.stringify({ name, address, phone })}::jsonb)`;
  revalidatePath("/settings");
}

// "สร้างรหัสใหม่": revoke every active invite code of the company, then create one new code (expires in 30 days).
export async function regenerateInvite() {
  const { userId, companyId, role } = await requireMember();
  if (issuableRoles(role).length === 0) redirect("/settings?error=forbidden");

  const sql = getSql();
  await sql`
    update invite_codes set revoked_at = now()
    where company_id = ${companyId} and revoked_at is null`;
  const expiresAt = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const [invite] = await sql`
    insert into invite_codes (company_id, code, role, created_by, expires_at)
    values (${companyId}, ${randomInviteCode()}, 'employee', ${userId}, ${expiresAt})
    returning id`;
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'invite.regenerate', 'invite_code', ${String(invite.id)},
            ${JSON.stringify({ days: 30 })}::jsonb)`;
  revalidatePath("/settings");
}

// Per-employee day type (work / off / leave) set from the individual calendar; empty value clears it.
export async function setDayType(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  const employeeId = String(formData.get("employee_id") ?? "");
  const day = String(formData.get("day") ?? "");
  const type = String(formData.get("type") ?? "");
  const back = `/calendar?mode=emp&emp=${encodeURIComponent(employeeId)}&month=${day.slice(0, 7)}&day=${day}`;
  if (!["owner", "admin", "manager"].includes(role)) redirect(`${back}&error=forbidden`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !["", "work", "off", "leave"].includes(type)) redirect(back);

  const sql = getSql();
  const emp = await sql`select id from employees where id = ${employeeId} and company_id = ${companyId}`;
  if (emp.length === 0) redirect("/calendar");
  if (type === "") {
    await sql`delete from employee_day_types where employee_id = ${employeeId} and day = ${day}::date`;
  } else {
    await sql`
      insert into employee_day_types (company_id, employee_id, day, day_type)
      values (${companyId}, ${employeeId}, ${day}::date, ${type})
      on conflict (employee_id, day) do update set day_type = excluded.day_type`;
  }
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'day.set', 'employee', ${employeeId},
            ${JSON.stringify({ day, type })}::jsonb)`;
  revalidatePath("/calendar");
  redirect(back);
}

// ===== Images: stored as small data URLs (the browser shrinks them first) =====
function cleanImage(formData: FormData): string | null | undefined {
  if (formData.get("remove")) return null;
  const v = String(formData.get("image") ?? "");
  if (!v) return undefined;
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || v.length > 200_000) return undefined;
  return v;
}

export async function updateCompanyLogo(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  if (role !== "owner") redirect("/settings?error=forbidden");
  const img = cleanImage(formData);
  if (img === undefined) return;
  const sql = getSql();
  await sql`update companies set logo_url = ${img}, updated_at = now() where id = ${companyId}`;
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'company.logo', 'company', ${String(companyId)}, '{}'::jsonb)`;
  revalidatePath("/", "layout");
}

export async function updateMyPhoto(formData: FormData) {
  const userId = await requireUserId();
  const img = cleanImage(formData);
  if (img === undefined) return;
  await getSql()`update app_users set photo_url = ${img} where id = ${userId}`;
  revalidatePath("/", "layout");
}

export async function updateEmployeePhoto(empId: string, formData: FormData) {
  const { companyId, role } = await requireMember();
  if (!["owner", "admin"].includes(role)) redirect("/settings?error=forbidden");
  const img = cleanImage(formData);
  if (img === undefined) return;
  await getSql()`
    update employees set photo_url = ${img}, updated_at = now()
    where id = ${empId} and company_id = ${companyId}`;
  revalidatePath("/", "layout");
}

// Owner: where the company logo sits on the card header and how big it is.
export async function updateCardLogoStyle(formData: FormData) {
  const { companyId, role } = await requireMember();
  if (role !== "owner") redirect("/settings?error=forbidden");
  const pos = String(formData.get("pos") ?? "top");
  const size = String(formData.get("size") ?? "m");
  if (!["top", "left", "right"].includes(pos) || !["s", "m", "l"].includes(size)) return;
  await getSql()`update companies set card_logo_pos = ${pos}, card_logo_size = ${size}, updated_at = now() where id = ${companyId}`;
  revalidatePath("/", "layout");
}

// Per-employee weekly days off (e.g. Mon-Fri worker who rests every Wednesday).
// toggle: flip one weekday; reset: follow the company schedule again. Owner, admin and manager.
export async function setEmpWeekday(formData: FormData) {
  const { userId, companyId, role } = await requireMember();
  const employeeId = String(formData.get("employee_id") ?? "");
  const month = String(formData.get("month") ?? "");
  const back = `/calendar?mode=emp&emp=${encodeURIComponent(employeeId)}${/^\d{4}-\d{2}$/.test(month) ? `&month=${month}` : ""}`;
  if (!["owner", "admin", "manager"].includes(role)) redirect(`${back}&error=forbidden`);
  const sql = getSql();
  const rows = await sql`select off_dows from employees where id = ${employeeId} and company_id = ${companyId}`;
  if (rows.length === 0) redirect("/calendar");

  let next: number[] | null;
  if (formData.get("reset")) {
    next = null;
  } else {
    const w = Number(formData.get("weekday"));
    if (!Number.isInteger(w) || w < 0 || w > 6) redirect(back);
    let current: number[];
    if (rows[0].off_dows) {
      current = (rows[0].off_dows as number[]).map(Number);
    } else {
      const sched = await sql`select weekday, is_workday from company_weekly_schedule where company_id = ${companyId}`;
      const map = new Map<number, boolean>();
      for (const r of sched) map.set(Number(r.weekday), Boolean(r.is_workday));
      current = [0, 1, 2, 3, 4, 5, 6].filter((d) => !(map.get(d) ?? (d >= 1 && d <= 5)));
    }
    next = current.includes(w) ? current.filter((d) => d !== w) : [...current, w].sort();
  }
  await sql`update employees set off_dows = ${next}::smallint[], updated_at = now() where id = ${employeeId}`;
  await sql`
    insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
    values (${companyId}, ${userId}, 'employee.weekly', 'employee', ${employeeId},
            ${JSON.stringify({ off_dows: next })}::jsonb)`;
  revalidatePath("/calendar");
  redirect(back);
}

// ---------- Working time and shifts (owner / admin) ----------
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function readTimes(formData: FormData) {
  const start = String(formData.get("start") ?? "");
  const end = String(formData.get("end") ?? "");
  const grace = Number(formData.get("grace") ?? 10);
  if (!HHMM.test(start) || !HHMM.test(end) || !Number.isInteger(grace) || grace < 0 || grace > 120) return null;
  return { start, end, grace };
}

async function requireAdminMember() {
  const m = await requireMember();
  if (!["owner", "admin"].includes(m.role)) redirect("/settings?error=forbidden");
  return m;
}

export async function updateWorkTime(formData: FormData) {
  const { userId, companyId } = await requireAdminMember();
  const t = readTimes(formData);
  if (!t) redirect("/settings?error=time");
  const sql = getSql();
  await sql`update companies set work_start = ${t.start}::time, work_end = ${t.end}::time,
            late_grace_min = ${t.grace}, updated_at = now() where id = ${companyId}`;
  await sql`insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
            values (${companyId}, ${userId}, 'company.worktime', 'company', ${String(companyId)}, ${JSON.stringify(t)}::jsonb)`;
  revalidatePath("/", "layout");
  redirect("/settings");
}

export async function saveShift(formData: FormData) {
  const { userId, companyId } = await requireAdminMember();
  const t = readTimes(formData);
  const name = String(formData.get("name") ?? "").trim().slice(0, 40);
  const id = String(formData.get("id") ?? "");
  if (!t || !name) redirect("/settings?error=time");
  const sql = getSql();
  if (id) {
    await sql`update shifts set name = ${name}, start_time = ${t.start}::time, end_time = ${t.end}::time, grace_min = ${t.grace}
              where id = ${id} and company_id = ${companyId}`;
  } else {
    await sql`insert into shifts (company_id, name, start_time, end_time, grace_min)
              values (${companyId}, ${name}, ${t.start}::time, ${t.end}::time, ${t.grace})`;
  }
  await sql`insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
            values (${companyId}, ${userId}, 'shift.save', 'shift', ${id || "new"}, ${JSON.stringify({ name, ...t })}::jsonb)`;
  revalidatePath("/", "layout");
  redirect("/settings");
}

export async function deleteShift(formData: FormData) {
  const { userId, companyId } = await requireAdminMember();
  const id = String(formData.get("id") ?? "");
  const sql = getSql();
  // employees.shift_id is ON DELETE SET NULL: those employees fall back to the company's time.
  await sql`delete from shifts where id = ${id} and company_id = ${companyId}`;
  await sql`insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
            values (${companyId}, ${userId}, 'shift.delete', 'shift', ${id}, '{}'::jsonb)`;
  revalidatePath("/", "layout");
  redirect("/settings");
}

export async function setEmployeeShift(formData: FormData) {
  const { userId, companyId } = await requireAdminMember();
  const employeeId = String(formData.get("employee_id") ?? "");
  const shiftId = String(formData.get("shift_id") ?? "");
  const sql = getSql();
  if (shiftId) {
    const ok = await sql`select 1 from shifts where id = ${shiftId} and company_id = ${companyId}`;
    if (ok.length === 0) redirect(`/employees/${employeeId}?error=forbidden`);
  }
  const r = await sql`update employees set shift_id = ${shiftId || null}, updated_at = now()
                      where id = ${employeeId} and company_id = ${companyId} returning id`;
  if (r.length === 0) redirect("/employees?error=not_found");
  await sql`insert into audit_logs (company_id, actor_id, action, target_type, target_id, detail)
            values (${companyId}, ${userId}, 'employee.shift', 'employee', ${employeeId}, ${JSON.stringify({ shift_id: shiftId || null })}::jsonb)`;
  revalidatePath("/", "layout");
  redirect(`/employees/${employeeId}`);
}
