import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import OnboardingTour from "@/components/OnboardingTour";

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
  const hasCompany = Boolean(me?.company_name);
  const showTour = !me?.onboarded_at;

  if (!hasCompany && !showTour) redirect("/settings");

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      {showTour && <OnboardingTour next={hasCompany ? "/" : "/settings"} />}
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">หน้าแรก</h1>
        <div className="flex gap-2">
          {hasCompany && ["owner", "admin", "manager"].includes(me.role) && (
            <Link href="/employees" className="rounded-xl border border-gray-300 px-3 py-2 text-sm">
              พนักงาน
            </Link>
          )}
          <Link href="/settings" className="rounded-xl border border-gray-300 px-3 py-2 text-sm">
            ตั้งค่า
          </Link>
        </div>
      </header>
      {hasCompany ? (
        <section className="rounded-2xl border border-gray-200 p-4">
          <p className="font-medium">{me.company_name}</p>
          <p className="text-sm text-gray-600">บทบาท: {me.role}</p>
        </section>
      ) : (
        <p className="text-sm text-gray-600">ยังไม่ได้เข้าร่วมบริษัท กดปุ่มตั้งค่าเพื่อเริ่มต้น</p>
      )}
    </main>
  );
}
