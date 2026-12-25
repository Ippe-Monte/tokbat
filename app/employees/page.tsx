import PageBar from "@/components/PageBar";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSql } from "@/lib/db";
import { getMe, MANAGE_ROLES } from "@/lib/me";
import Icon from "@/components/Icon";

const ERRORS: Record<string, string> = {
  forbidden: "ไม่มีสิทธิ์ทำรายการนี้",
  not_found: "ไม่พบพนักงานที่ใช้งานอยู่",
};
type Params = { error?: string; q?: string; f?: string };

export default function EmployeesPage(props: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={null}>
      <EmployeesContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function EmployeesContent({ searchParams }: { searchParams: Promise<Params> }) {
  const { error, q = "", f } = await searchParams;
  const filter = f === "resigned" || f === "all" ? f : "active";
  const me = await getMe();
  if (!MANAGE_ROLES.includes(me.role)) redirect("/");

  const rows = (await getSql()`
    select e.id, e.emp_no, e.full_name, e.position, e.status,
           coalesce(u.role in ('admin', 'owner'), false) as staff,
           exists (select 1 from employee_cards c where c.employee_id = e.id and c.revoked_at is null) as has_card
    from employees e
    left join app_users u on u.id = e.user_id
    where e.company_id = ${me.companyId}
      and (${filter} = 'all' or e.status = ${filter})
      and (${q.trim()} = '' or e.full_name ilike ${"%" + q.trim() + "%"} or e.emp_no ilike ${"%" + q.trim() + "%"})
    order by e.emp_no`) as Record<string, any>[];

  const href = (k: string) => `/employees?f=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <PageBar title="บัตรพนักงาน" />
      <div className="flex flex-col gap-3 px-3.5 pt-2">
        {error && ERRORS[error] && (
          <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[error]}</p>
        )}
        <form className="card" style={{ padding: "8px 14px", display: "flex", alignItems: "center", gap: 8 }}>
          <Icon name="search" size={18} />
          <input type="hidden" name="f" value={filter} />
          <input className="inp" name="q" defaultValue={q} placeholder="ค้นหาชื่อหรือรหัส"
            style={{ border: 0, height: 36, padding: 0, background: "transparent" }} />
        </form>
        <div className="filters">
          {[["active", "กำลังทำงาน"], ["resigned", "ออกจากงาน"], ["all", "ทั้งหมด"]].map(([k, l]) => (
            <Link key={k} href={href(k)} className={`fchip ${filter === k ? "on" : ""}`}>{l}</Link>
          ))}
        </div>
        <div className="card">
          {rows.length === 0 && <div className="empty"><div className="ei"><Icon name="search" size={24} /></div>ไม่พบพนักงานในรายการนี้</div>}
          {rows.map((e) => (
            <Link key={String(e.id)} href={`/employees/${e.id}`} className="row">
              <span className="thumb">{String(e.full_name).charAt(0)}</span>
              <span className="grow">
                <span className="t">{String(e.full_name)}</span>
                <span className="s">{e.staff ? "ผู้ดูแล" : String(e.emp_no)}{e.position ? ` · ${String(e.position)}` : ""}{e.status === "active" && !e.has_card && !e.staff ? " · ยังไม่มีบัตร" : ""}</span>
              </span>
              {e.status === "active" ? <span className="chip in">ใช้งาน</span> : <span className="chip off">ออกจากงานแล้ว</span>}
              <span style={{ color: "var(--muted)" }}><Icon name="right" size={18} /></span>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
