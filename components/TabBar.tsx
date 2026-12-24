import Link from "next/link";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import { MANAGE_ROLES } from "@/lib/me";
import { effectiveRole } from "@/lib/role";

// Bottom navigation for signed-in users who belong to a company.
// Renders nothing otherwise (no redirects here, the pages handle that).
export default async function TabBar() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const row = (await getSql()`
    select role, company_id from app_users where id = ${session.user.id}`)[0];
  if (!row?.company_id) return null;

  const manage = MANAGE_ROLES.includes(await effectiveRole(String(row.role)));
  const tabs = [
    { href: "/", label: "หน้าแรก", icon: "⌂", show: true },
    { href: "/kiosk", label: "ลงเวลา", icon: "▣", show: manage },
    { href: "/calendar", label: "ปฏิทิน", icon: "▦", show: true },
    { href: "/employees", label: "พนักงาน", icon: "☰", show: manage },
    { href: "/settings", label: "ตั้งค่า", icon: "⚙", show: true },
  ].filter((t) => t.show);

  return (
    <nav className="tabbar" aria-label="เมนูหลัก">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className="tab">
          <span className="text-base">{t.icon}</span>
          <span>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}
