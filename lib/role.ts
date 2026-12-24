import { cookies } from "next/headers";

// Preview switch for owner and admin only. It changes what the UI shows,
// so the owner can check the manager and employee views. Server actions
// still check the real role stored in the database.
export const VIEW_COOKIE = "tokbat_view_role";
export const PREVIEW_ROLES = ["manager", "employee"];
export const SWITCHER_ROLES = ["owner", "admin"];

export async function readViewRole(realRole: string | null | undefined): Promise<string | null> {
  if (!realRole || !SWITCHER_ROLES.includes(realRole)) return null;
  const value = (await cookies()).get(VIEW_COOKIE)?.value;
  return value && PREVIEW_ROLES.includes(value) ? value : null;
}

// Role used for what the screen shows: the preview role when switched, otherwise the real role.
export async function effectiveRole(realRole: string): Promise<string> {
  return (await readViewRole(realRole)) ?? realRole;
}
