import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import { effectiveRole } from "@/lib/role";

export type Me = { userId: string; companyId: string; companyName: string; role: string; realRole: string };

export const MANAGE_ROLES = ["owner", "admin", "manager"];
export const ADMIN_ROLES = ["owner", "admin"];

export async function getMe(): Promise<Me> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const row = (await getSql()`
    select u.role, u.company_id, c.name as company_name
    from app_users u
    left join companies c on c.id = u.company_id
    where u.id = ${session.user.id}`)[0];
  if (!row?.company_id) redirect("/settings");
  const realRole = String(row.role);
  return {
    userId: session.user.id,
    companyId: String(row.company_id),
    companyName: String(row.company_name),
    role: await effectiveRole(realRole),
    realRole,
  };
}
