import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import OnboardingTour from "@/components/OnboardingTour";
import QRCode from "qrcode";
import { MANAGE_ROLES, ADMIN_ROLES } from "@/lib/me";
import { effectiveRole } from "@/lib/role";

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const rows = await getSql()`
    select u.onboarded_at, u.role, c.name as company_name
    from app_users u
    left join companies c on c.id = u.company_id
    where u.id = ${session.user.id}`;
  const me = rows[0];
  const role = me?.role ? await effectiveRole(String(me.role)) : "";
  const hasCompany = Boolean(me?.company_name);
  const ownCard = hasCompany
    ? (await getSql()`
        select c.qr_token, e.emp_no, e.full_name
        from employees e join employee_cards c on c.employee_id = e.id and c.revoked_at is null
        where e.user_id = ${session.user.id} and e.status = 'active'
        limit 1`)[0] as Record<string, any> | undefined
    : undefined;
  const ownQr = ownCard ? await QRCode.toDataURL(String(ownCard.qr_token), { width: 180, margin: 1 }) : null;
  const showTour = !me?.onboarded_at;

  if (!hasCompany && !showTour) redirect("/settings");

  return (
    <main className="mx-auto flex max-w-[440px] flex-col gap-4 px-[14px] pb-6 pt-2">
      {showTour && <OnboardingTour next={hasCompany ? "/" : "/settings"} />}
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">หน้าแรก</h1>
        <div className="flex gap-2">
          {hasCompany && MANAGE_ROLES.includes(role) && (
            <Link href="/employees" className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm">
              พนักงาน
            </Link>
          )}
          <Link href="/settings" className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm">
            ตั้งค่า
          </Link>
        </div>
      </header>
      {hasCompany ? (
        <>
          <section className="card p-4">
            <p className="font-medium">{me.company_name}</p>
            <p className="text-sm text-[var(--muted)]">บทบาท: {role}</p>
          </section>
          <nav className="grid grid-cols-2 gap-2 text-sm">
            {MANAGE_ROLES.includes(role) && (
              <Link href="/kiosk" className="rounded-xl border border-[var(--line)] px-3 py-3 text-center">ลงเวลา</Link>
            )}
            {MANAGE_ROLES.includes(role) && (
              <Link href="/attendance" className="rounded-xl border border-[var(--line)] px-3 py-3 text-center">การเข้างาน</Link>
            )}
            <Link href="/calendar" className="rounded-xl border border-[var(--line)] px-3 py-3 text-center">ปฏิทินทีม</Link>
            {ADMIN_ROLES.includes(role) && (
              <Link href="/audit" className="rounded-xl border border-[var(--line)] px-3 py-3 text-center">ประวัติการแก้ไข</Link>
            )}
          </nav>
          {ownCard && ownQr && (
            <section className="flex flex-col items-center gap-2 card p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ownQr} alt="บัตรพนักงานของฉัน" width={180} height={180} />
              <p className="text-sm">{String(ownCard.full_name)} · {String(ownCard.emp_no)}</p>
            </section>
          )}
        </>
      ) : (
        <p className="text-sm text-[var(--muted)]">ยังไม่ได้เข้าร่วมบริษัท กดปุ่มตั้งค่าเพื่อเริ่มต้น</p>
      )}
    </main>
  );
}
