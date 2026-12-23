"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";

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

  await sql`
    update app_users set company_id = ${rows[0].company_id}, role = ${rows[0].role}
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

  const requestedRole = String(formData.get("role") ?? "employee");
  if (!allowed.includes(requestedRole)) redirect("/settings?error=forbidden");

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
