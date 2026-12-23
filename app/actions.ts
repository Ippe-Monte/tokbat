"use server";

import { redirect } from "next/navigation";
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
