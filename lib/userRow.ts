import { cache } from "react";
import { getSql } from "@/lib/db";

export type UserRow = {
  role: string | null;
  company_id: string | null;
  company_name: string | null;
  onboarded_at: string | null;
  photo_url: string | null;
};

// One DB round trip per request, shared by the header, tab bar, tour and page.
export const getUserRow = cache(async (userId: string): Promise<UserRow | undefined> => {
  const rows = await getSql()`
    select u.role, u.company_id, c.name as company_name, u.onboarded_at, u.photo_url
    from app_users u
    left join companies c on c.id = u.company_id
    where u.id = ${userId}`;
  return rows[0] as UserRow | undefined;
});
