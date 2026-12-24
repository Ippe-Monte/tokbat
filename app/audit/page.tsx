import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, ADMIN_ROLES } from "@/lib/me";
import { getSql } from "@/lib/db";

const ACTION_LABEL: Record<string, string> = {
  "invite.create": "สร้างรหัสเชิญ",
  "invite.revoke": "ยกเลิกรหัสเชิญ",
  "card.issue": "ออกบัตรพนักงาน",
  "card.revoke": "ยกเลิกบัตรพนักงาน",
  "employee.update": "แก้ไขข้อมูลพนักงาน",
  "employee.resign": "ลาออก",
  "holiday.add": "เพิ่มวันหยุด",
  "holiday.delete": "ลบวันหยุด",
  "schedule.update": "แก้ไขวันทำงาน",
};

export default function AuditPage() {
  return (
    <Suspense fallback={null}>
      <AuditContent />
    </Suspense>
  );
}

async function AuditContent() {
  const me = await getMe();
  if (!ADMIN_ROLES.includes(me.role)) redirect("/");
  const rows = await getSql()`
    select a.created_at, a.action, a.target_type, a.target_id, a.detail,
           coalesce(u.display_name, u.email, 'ระบบ') as actor
    from audit_logs a
    left join app_users u on u.id = a.actor_id
    where a.company_id = ${me.companyId}
    order by a.created_at desc
    limit 200`;

  return (
    <main className="mx-auto flex max-w-[440px] flex-col gap-4 px-[14px] pb-6 pt-2">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">ประวัติการแก้ไข</h1>
        <Link href="/" className="text-sm text-[var(--brand)]">กลับหน้าแรก</Link>
      </header>
      {rows.length === 0 && <p className="text-sm text-[var(--muted)]">ยังไม่มีประวัติ</p>}
      <ul className="flex flex-col gap-2">
        {(rows as Record<string, any>[]).map((r, i) => (
          <li key={i} className="rounded-xl border border-[var(--line)] p-3 text-sm">
            <p className="font-medium">{ACTION_LABEL[String(r.action)] ?? String(r.action)}</p>
            <p className="text-xs text-[var(--muted)]">
              {new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }).format(new Date(r.created_at))}
              {" · "}{String(r.actor)}
            </p>
            {r.target_id && <p className="text-xs text-[var(--muted)]">{String(r.target_type)}: {String(r.target_id)}</p>}
          </li>
        ))}
      </ul>
    </main>
  );
}
