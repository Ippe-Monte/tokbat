import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getUserRow } from "@/lib/userRow";
import { effectiveRole } from "@/lib/role";

export type Me = { userId: string; companyId: string; companyName: string; role: string; realRole: string };

export const MANAGE_ROLES = ["owner", "admin", "manager"];
export const ADMIN_ROLES = ["owner", "admin"];

export async function getMe(): Promise<Me> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const row = await getUserRow(session.user.id);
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
