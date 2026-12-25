import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { getSql } from "@/lib/db";
import { createCompany, resetOnboarding, setMemberRole, updateCompany, updateCompanyLogo, updateMyPhoto, updateCardLogoStyle } from "@/app/actions";
import JoinCompanyForm from "@/components/JoinCompanyForm";
import ImageUpload from "@/components/ImageUpload";
import InviteCard from "@/components/InviteCard";
import ShiftSettings from "@/components/ShiftSettings";
import ThemeSwitch from "@/components/ThemeSwitch";
import PageBar from "@/components/PageBar";
import Icon from "@/components/Icon";
import InstallApp from "@/components/InstallApp";
import { APP_VERSION, CHANGELOG } from "@/lib/version";
import { logoStyle, LOGO_POS_LABEL, LOGO_SIZE_LABEL } from "@/lib/cardStyle";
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
  time: "กรุณากรอกชื่อกะและเวลาให้ถูกต้อง",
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

// Mockup menu row: icon chip, title, caption, chevron. Used as a link or, with `children`, as a disclosure.
function Row({ icon, title, caption, href }: { icon: string; title: string; caption?: string; href?: string }) {
  const inner = (
    <>
      <span className="chipbox"><Icon name={icon} size={20} /></span>
      <span className="grow">
        <span className="t">{title}</span>
        {caption && <span className="s">{caption}</span>}
      </span>
      <span className="chev">›</span>
    </>
  );
  return href ? <Link href={href} className="row">{inner}</Link> : <span className="row">{inner}</span>;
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
    select u.role, u.display_name, u.email, c.id as company_id, c.name as company_name,
           c.address as company_address, c.phone as company_phone, c.logo_url as company_logo, c.card_logo_pos, c.card_logo_size, u.photo_url
    from app_users u
    left join companies c on c.id = u.company_id
    where u.id = ${session.user.id}`;
  const me = rows[0];
  const hasCompany = Boolean(me?.company_name);
  const role = me?.role ? await effectiveRole(String(me.role)) : "";
  const isOwner = role === "owner";
  const isAdmin = isOwner || role === "admin";
  const name = String(me?.display_name ?? me?.email ?? "ผู้ใช้");

  const errorBox = error && ERRORS[error] && (
    <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[error]}</p>
  );

  if (!hasCompany) {
    return (
      <>
        <PageBar title="ตั้งค่า" />
        <div className="flex flex-col gap-4 px-3.5 pt-2">
          {errorBox}
          <section className="card flex items-center gap-3 p-4">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--brand-soft)] text-lg font-bold text-[var(--brand)]">
              {name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{name}</p>
              <p className="truncate text-xs text-[var(--muted)]">ยังไม่ได้เข้าร่วมบริษัท</p>
            </div>
          </section>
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
          <div className="text-center text-xs text-[var(--muted)]">ตอกบัตร (TokBat) by Monte · {APP_VERSION}</div>
        </div>
      </>
    );
  }

  const companyId = String(me.company_id);
  const employees = isAdmin
    ? await getSql()`
        select e.id, e.emp_no, e.full_name, e.user_id, u.role as user_role
        from employees e
        left join app_users u on u.id = e.user_id
        where e.company_id = ${companyId} and e.status = 'active'
        order by e.emp_no`
    : [];
  const roleOptionsFor = (target: string | null) => {
    const base = isOwner ? ["employee", "manager", "admin"] : ["employee", "manager"];
    return target && !base.includes(target) ? [target, ...base] : base;
  };

  return (
    <>
      <PageBar title="ตั้งค่า" />
      <div className="flex flex-col gap-3.5 px-3.5 pt-2">
        {errorBox}

        {/* Profile card */}
        <section className="card" style={{ display: "block" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="thumb" style={{ width: 52, height: 52, background: "var(--brand-soft)", color: "var(--brand)", fontWeight: 700, fontSize: 18, overflow: "hidden" }}>
              {me.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={String(me.photo_url)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div style={{ fontWeight: 700 }} className="truncate">{name}</div>
              <div className="muted truncate">{String(me.company_name)} · {ROLE_LABEL[role] ?? role}</div>
            </div>
          </div>
          <details key={String(me.photo_url ?? "").length} style={{ marginTop: 12 }}>
            <summary className="muted" style={{ cursor: "pointer" }}>เปลี่ยนรูปโปรไฟล์ (ใช้บนบัตรพนักงาน)</summary>
            <div style={{ marginTop: 10 }}>
              <ImageUpload action={updateMyPhoto} current={me.photo_url ? String(me.photo_url) : null} kind="photo" label="รูปโปรไฟล์" />
            </div>
          </details>
        </section>

        {isAdmin && (
          <section className="card">
            <div className="cardhead">
              <h3>ข้อมูลบริษัท</h3>
              {isOwner && <span className="pill soft">แก้ไข</span>}
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div className="coprev" style={{ width: 64, height: 64, borderRadius: 16 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={String(me.company_logo ?? "/icon-192.png")} alt="โลโก้บริษัท" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{String(me.company_name)}</div>
                {me.company_address && <div className="muted">{String(me.company_address)}</div>}
                {me.company_phone && <div className="muted">โทร {String(me.company_phone)}</div>}
              </div>
            </div>
            {isOwner && (
              <details key={`${String(me.company_logo ?? "").length}-${String(me.card_logo_pos)}-${String(me.card_logo_size)}`} style={{ marginTop: 12 }}>
                <summary className="muted" style={{ cursor: "pointer" }}>แก้ไขโลโก้และตำแหน่งบนบัตร</summary>
                <div style={{ marginTop: 10 }}>
                <ImageUpload action={updateCompanyLogo} current={me.company_logo ? String(me.company_logo) : null} kind="logo" label="โลโก้" />
                <form action={updateCardLogoStyle} style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
                  <div>
                    <label className="lbl2">ตำแหน่งโลโก้บนบัตร</label>
                    <select name="pos" defaultValue={logoStyle(me.card_logo_pos, me.card_logo_size).pos} className="inp">
                      {Object.entries(LOGO_POS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="lbl2">ขนาดโลโก้</label>
                    <select name="size" defaultValue={logoStyle(me.card_logo_pos, me.card_logo_size).size} className="inp">
                      {Object.entries(LOGO_SIZE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <button type="submit" className="btn ghost">บันทึกรูปแบบ</button>
                </form>
                </div>
              </details>
            )}
            {isOwner && (
              <details style={{ marginTop: 12 }}>
                <summary className="muted" style={{ cursor: "pointer" }}>แก้ไขข้อมูลบริษัท</summary>
                <form action={updateCompany} className="flex flex-col gap-2" style={{ marginTop: 8 }}>
                  <label className="lbl2">ชื่อบริษัท</label>
                  <input name="name" required defaultValue={String(me.company_name)} className="inp" />
                  <label className="lbl2">ที่อยู่</label>
                  <input name="address" defaultValue={String(me.company_address ?? "")} className="inp" />
                  <label className="lbl2">โทรศัพท์</label>
                  <input name="phone" defaultValue={String(me.company_phone ?? "")} className="inp" />
                  <button type="submit" className="btn" style={{ marginTop: 6 }}>บันทึกข้อมูลบริษัท</button>
                </form>
              </details>
            )}
          </section>
        )}

        {isAdmin && <InviteCard companyId={companyId} />}

        {(isAdmin || role === "manager") && <Suspense fallback={null}><ShiftSettings companyId={companyId} /></Suspense>}

        {isAdmin && (
          <section className="card">
            <h3>สิทธิ์การใช้งาน</h3>
            <div className="muted" style={{ marginBottom: 6 }}>
              เจ้าของ: ทำได้ทุกอย่าง และตั้งผู้ดูแลได้ · ผู้ดูแล: ทำได้ทุกอย่างยกเว้นการตั้งผู้ดูแล · ผู้จัดการ: สแกน ดูประวัติและปฏิทิน และสร้างบัตร · พนักงาน: ดูข้อมูลของตัวเอง
            </div>
            {employees.length === 0 && <p className="muted">ยังไม่มีพนักงาน</p>}
            {employees.map((e: Record<string, any>) => {
              const linked = Boolean(e.user_id);
              const current: string | null = linked ? String(e.user_role) : null;
              const canChange = linked && current !== "owner" && (isOwner || current !== "admin");
              const options = roleOptionsFor(current);
              return (
                <div key={String(e.id)} className="row static">
                  <span className="thumb">{String(e.full_name).charAt(0)}</span>
                  <span className="grow">
                    <span className="t">{String(e.full_name)}</span>
                    <span className="s">{String(e.emp_no)}{!linked && " · ยังไม่มีบัญชี"}</span>
                  </span>
                  {linked && (
                    <form action={setMemberRole} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input type="hidden" name="employee_id" value={String(e.id)} />
                      <select name="role" defaultValue={current ?? "employee"} className="inp" style={{ width: "auto", height: 36, padding: "0 8px" }} disabled={!canChange}>
                        {options.map((r) => (
                          <option key={r} value={r} disabled={!["employee", "manager", "admin"].includes(r) || (r === "admin" && !isOwner && r !== current)}>
                            {ROLE_LABEL[r] ?? r}
                          </option>
                        ))}
                      </select>
                      {canChange && <button type="submit" className="pill soft">บันทึก</button>}
                    </form>
                  )}
                </div>
              );
            })}
          </section>
        )}

        <section className="card">
          <ThemeSwitch />
          <InstallApp />
        </section>

        <section className="card">
          <div className="muted">ตอกบัตร (TokBat) by Monte · {APP_VERSION}</div>
        </section>

        <section className="card">
          {isAdmin && <Row href="/audit" icon="list" title="ประวัติการแก้ไข" caption="ดูการเปลี่ยนแปลงทั้งหมด" />}
          <details>
            <summary className="row" style={{ listStyle: "none", cursor: "pointer" }}>
              <span className="chipbox"><Icon name="info" size={20} /></span>
              <span className="grow"><span className="t">อ่านก่อน</span><span className="s">ข้อมูลตัวอย่าง วิธีใช้ และการติดตั้ง</span></span>
              <span className="chev">›</span>
            </summary>
            <div className="muted" style={{ padding: "0 4px 10px" }}>
              ระบบบันทึกเวลาเข้า-ออกงานด้วยบัตร QR ข้อมูลทั้งหมดเก็บในฐานข้อมูลของบริษัท เจ้าของหรือผู้ดูแลเป็นผู้ออกบัตรและกำหนดสิทธิ์ใช้งาน
            </div>
          </details>
          <details>
            <summary className="row" style={{ listStyle: "none", cursor: "pointer" }}>
              <span className="chipbox"><Icon name="doc" size={20} /></span>
              <span className="grow"><span className="t">ประวัติเวอร์ชัน</span><span className="s">{APP_VERSION}</span></span>
              <span className="chev">›</span>
            </summary>
            <ul className="muted" style={{ padding: "0 4px 10px 22px", listStyle: "disc" }}>
              {CHANGELOG.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </details>
          <details>
            <summary className="row" style={{ listStyle: "none", cursor: "pointer" }}>
              <span className="chipbox"><Icon name="lock" size={20} /></span>
              <span className="grow"><span className="t">นโยบายความเป็นส่วนตัว</span></span>
              <span className="chev">›</span>
            </summary>
            <div className="muted" style={{ padding: "0 4px 10px" }}>
              ใช้ข้อมูลเฉพาะเพื่อการลงเวลาเข้า-ออกงานของบริษัท เท่านั้น
            </div>
          </details>
          <form action={resetOnboarding}>
            <button type="submit" className="row" style={{ width: "100%" }}>
              <span className="chipbox"><Icon name="info" size={20} /></span>
              <span className="grow"><span className="t">แนะนำการใช้งาน</span></span>
              <span className="chev">›</span>
            </button>
          </form>
          <form action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}>
            <button type="submit" className="row" style={{ width: "100%" }}>
              <span className="chipbox" style={{ background: "var(--danger-soft)", color: "var(--danger)" }}><Icon name="logout" size={20} /></span>
              <span className="grow"><span className="t" style={{ color: "var(--danger)" }}>ออกจากระบบ</span></span>
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
