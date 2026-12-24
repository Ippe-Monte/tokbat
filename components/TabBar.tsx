import Link from "next/link";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import { MANAGE_ROLES } from "@/lib/me";
import { effectiveRole } from "@/lib/role";
import TabBarClient from "@/components/TabBarClient";

// Bottom navigation for signed-in users who belong to a company.
// Renders nothing otherwise (no redirects here, the pages handle that).
export default async function TabBar() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const row = (await getSql()`
    select role, company_id from app_users where id = ${session.user.id}`)[0];
  if (!row?.company_id) return null;

  const manage = MANAGE_ROLES.includes(await effectiveRole(String(row.role)));
  const tabs = manage
    ? [
        { href: "/kiosk", label: "ตู้สแกน", icon: "scan" },
        { href: "/employees", label: "บัตร", icon: "card" },
        { href: "/calendar", label: "ปฏิทิน", icon: "cal" },
        { href: "/attendance", label: "ประวัติ", icon: "list" },
        { href: "/settings", label: "ตั้งค่า", icon: "gear" },
      ]
    : [
        { href: "/mycard", label: "บัตรของฉัน", icon: "card" },
        { href: "/calendar", label: "ปฏิทิน", icon: "cal" },
        { href: "/myhistory", label: "ประวัติ", icon: "list" },
        { href: "/settings", label: "ตั้งค่า", icon: "gear" },
      ];

  return <TabBarClient tabs={tabs} />;
}
