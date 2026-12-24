import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { getSql } from "@/lib/db";
import { createCompany } from "@/app/actions";
import JoinCompanyForm from "@/components/JoinCompanyForm";
import InviteCodes from "@/components/InviteCodes";
import { effectiveRole } from "@/lib/role";

const ERRORS: Record<string, string> = {
  name: "กรุณากรอกชื่อบริษัท",
  code: "กรุณากรอกรหัสเชิญ หรือสแกน QR",
  invalid: "รหัสเชิญไม่ถูกต้องหรือหมดอายุ",
  has_company: "บัญชีนี้อยู่ในบริษัทแล้ว",
  forbidden: "ไม่มีสิทธิ์ทำรายการนี้",
};

export default function SettingsPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <SettingsContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function SettingsContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const rows = await getSql()`
    select u.role, c.id as company_id, c.name as company_name
    from app_users u
    left join companies c on c.id = u.company_id
    where u.id = ${session.user.id}`;
  const me = rows[0];
  const hasCompany = Boolean(me?.company_name);
  const role = me?.role ? await effectiveRole(String(me.role)) : "";

  return (
    <main className="mx-auto flex max-w-[440px] flex-col gap-6 px-[14px] pb-6 pt-2">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">ตั้งค่า</h1>
        <Link href="/" className="text-sm text-[var(--brand)]">กลับหน้าแรก</Link>
      </header>

      {error && ERRORS[error] && (
        <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[error]}</p>
      )}

      {hasCompany ? (
        <>
          <section className="card p-4">
            <p className="font-medium">{me.company_name}</p>
            <p className="text-sm text-[var(--muted)]">บทบาท: {role}</p>
          </section>
          {(role === "owner" || role === "admin") && (
            <InviteCodes companyId={String(me.company_id)} role={role} />
          )}
        </>
      ) : (
        <>
          <section className="flex flex-col gap-3 card p-4">
            <h2 className="font-semibold">สร้างบริษัท</h2>
            <form action={createCompany} className="flex flex-col gap-3">
              <input name="name" placeholder="ชื่อบริษัท" required
                className="rounded-xl border border-[var(--line)] px-4 py-3" />
              <input name="address" placeholder="ที่อยู่ (ไม่บังคับ)"
                className="rounded-xl border border-[var(--line)] px-4 py-3" />
              <input name="phone" placeholder="โทรศัพท์ (ไม่บังคับ)"
                className="rounded-xl border border-[var(--line)] px-4 py-3" />
              <button type="submit" className="rounded-xl bg-[var(--brand)] px-4 py-3 font-medium text-white">
                สร้างบริษัท
              </button>
            </form>
          </section>

          <section className="flex flex-col gap-3 card p-4">
            <h2 className="font-semibold">เข้าร่วมบริษัท</h2>
            <JoinCompanyForm />
          </section>
        </>
      )}

      <form action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}>
        <button type="submit" className="w-full rounded-xl border border-[var(--line)] px-4 py-3 text-sm">
          ออกจากระบบ
        </button>
      </form>
    </main>
  );
}
