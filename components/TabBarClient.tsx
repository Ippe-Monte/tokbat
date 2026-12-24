"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";

export type Tab = { href: string; label: string; icon: string };

// Bottom tab bar, same markup as mockup V.1.04.01 (.tabbar / .tab / .tic).
export default function TabBarClient({ tabs }: { tabs: Tab[] }) {
  const pathname = usePathname();
  return (
    <nav className="tabbar" id="tabbar" aria-label="เมนูหลัก">
      {tabs.map((t) => {
        const on = pathname === t.href || pathname.startsWith(`${t.href}/`);
        return (
          <Link key={t.href} href={t.href} className={`tab ${on ? "on" : ""}`}>
            <span className="tic">
              <Icon name={t.icon} size={20} />
            </span>
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
