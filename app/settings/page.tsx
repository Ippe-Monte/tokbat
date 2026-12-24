import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { getSql } from "@/lib/db";
import { createCompany, resetOnboarding } from "@/app/actions";
import JoinCompanyForm from "@/components/JoinCompanyForm";
import InviteCodes from "@/components/InviteCodes";
import PageBar from "@/components/PageBar";
import Icon from "@/components/Icon";
import InstallApp from "@/components/InstallApp";
import { APP_VERSION } from "@/lib/version";
import { effectiveRole } from "@/lib/role";

const ROLE_LABEL: Record<string, string> = {
  owner: "เจ้าของ",
  admin: "ผู้ดูแล",
  manager: "ผู้จัดการ",
  employee: "พนักงาน",
};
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

function MenuRow({ href, icon, label, caption }: { href: string; icon: string; label: string; caption?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        {caption && <span className="block truncate text-xs text-[var(--muted)]">{caption}</span>}
      </span>
      <span className="text-[var(--muted)]">›</span>
    </Link>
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
    select u.role, u.display_name, u.email, c.id as company_id, c.name as company_name
    from app_users u
    left join companies c on c.id = u.company_id
    where u.id = ${session.user.id}`;
  const me = rows[0];
  const hasCompany = Boolean(me?.company_name);
  const role = me?.role ? await effectiveRole(String(me.role)) : "";
  const isAdmin = role === "owner" || role === "admin";
  const name = String(me?.display_name ?? me?.email ?? "ผู้ใช้");

  return (
    <>
      <PageBar title="ตั้งค่า" />
      <div className="flex flex-col gap-4 px-3.5 pt-2">
        {error && ERRORS[error] && (
          <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[error]}</p>
        )}

        <section className="card flex items-center gap-3 p-4">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--brand-soft)] text-lg font-bold text-[var(--brand)]">
            {name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-xs text-[var(--muted)]">
              {hasCompany ? `${String(me.company_name)} · ${ROLE_LABEL[role] ?? role}` : "ยังไม่ได้เข้าร่วมบริษัท"}
            </p>
          </div>
        </section>

        {hasCompany ? (
          <>
            <section className="card divide-y divide-[var(--line)]">
              <MenuRow href="/calendar" icon="cal" label="วันทำงานและวันหยุด" caption="ดูปฏิทินบริษัท" />
              {isAdmin && <MenuRow href="#invite" icon="card" label="รหัสเชิญ" caption="สร้างและยกเลิกรหัสเชิญ" />}
              {isAdmin && <MenuRow href="/audit" icon="list" label="ประวัติการแก้ไข" caption="ดูการเปลี่ยนแปลงทั้งหมด" />}
            </section>

            {isAdmin && (
              <section id="invite" className="scroll-mt-32">
                <InviteCodes companyId={String(me.company_id)} role={role} />
              </section>
            )}

            <section className="card divide-y divide-[var(--line)]">
              <form action={resetOnboarding}>
                <button type="submit" className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--gray-soft)]">?</span>
                  <span className="flex-1 text-sm font-medium">แนะนำการใช้งาน</span>
                </button>
              </form>
            </section>
          </>
        ) : (
          <>
            <section className="card flex flex-col gap-3 p-4">
              <h2 className="font-semibold">สร้างบริษัท</h2>
              <form action={createCompany} className="flex flex-col gap-3">
                <input name="name" placeholder="ชื่อบริษัท" required className="field" />
                <input name="address" placeholder="ที่อยู่ (ไม่บังคับ)" className="field" />
                <input name="phone" placeholder="โทรศัพท์ (ไม่บังคับ)" className="field" />
                <button type="submit" className="btn-primary">สร้างบริษัท</button>
              </form>
            </section>
            <section className="card flex flex-col gap-3 p-4">
              <h2 className="font-semibold">เข้าร่วมบริษัท</h2>
              <JoinCompanyForm />
            </section>
          </>
        )}

        <section className="card divide-y divide-[var(--line)]">
          <InstallApp />
        </section>

        <div className="text-center text-xs text-[var(--muted)]">เวอร์ชัน {APP_VERSION}</div>

        <form action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}>
          <button type="submit" className="w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--danger)]">
            ออกจากระบบ
          </button>
        </form>
      </div>
    </>
  );
}
