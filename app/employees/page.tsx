import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { getSql } from "@/lib/db";
import { issueCard, revokeCard } from "@/app/actions";
import { getMe, ADMIN_ROLES } from "@/lib/me";

const ERRORS: Record<string, string> = {
  forbidden: "ไม่มีสิทธิ์ทำรายการนี้",
  not_found: "ไม่พบพนักงานที่ใช้งานอยู่",
};

export default function EmployeesPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <EmployeesContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function EmployeesContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const me = await getMe();
  if (!["owner", "admin", "manager"].includes(me.role)) redirect("/");
  const sql = getSql();

  const employees = await sql`
    select e.id, e.emp_no, e.full_name, e.position, e.status,
           c.id as card_id, c.qr_token
    from employees e
    left join employee_cards c on c.employee_id = e.id and c.revoked_at is null
    where e.company_id = ${me.companyId}
    order by e.emp_no`;

  type Item = {
    id: string; emp_no: string; full_name: string; status: string;
    card_id: string; qr: string | null;
  };
  const items: Item[] = await Promise.all(
    employees.map(async (row: Record<string, any>) => ({
      id: String(row.id),
      emp_no: String(row.emp_no),
      full_name: String(row.full_name),
      status: String(row.status),
      card_id: row.card_id ? String(row.card_id) : "",
      qr: row.qr_token ? await QRCode.toDataURL(String(row.qr_token), { width: 140, margin: 1 }) : null,
    })),
  );

  return (
    <main className="mx-auto flex max-w-[440px] flex-col gap-4 px-[14px] pb-6 pt-2">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">พนักงาน</h1>
        <Link href="/" className="text-sm text-[var(--brand)]">กลับหน้าแรก</Link>
      </header>

      {error && ERRORS[error] && (
        <p className="rounded-xl bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">{ERRORS[error]}</p>
      )}

      {items.length === 0 && <p className="text-sm text-[var(--muted)]">ยังไม่มีพนักงาน</p>}

      <ul className="flex flex-col gap-3">
        {items.map((e) => (
          <li key={e.id} className="flex flex-col gap-2 card p-4">
            <Link href={`/employees/${e.id}`} className="flex items-center justify-between">
              <div>
                <p className="font-medium">{e.full_name}</p>
                <p className="text-xs text-[var(--muted)]">{e.emp_no} · {e.status === "active" ? "กำลังทำงาน" : "ลาออกแล้ว"}</p>
              </div>
              <span className="text-xs text-[var(--brand)]">รายละเอียด</span>
            </Link>
            {e.status === "active" && (
              e.qr ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.qr} alt={`QR ${e.emp_no}`} width={140} height={140} className="mx-auto" />
                  {ADMIN_ROLES.includes(me.role) && e.card_id && (
                    <a href={`/api/cards/${e.card_id}/png`}
                      className="w-full rounded-xl border border-[var(--line)] px-3 py-2 text-center text-sm">
                      ดาวน์โหลดบัตร PNG
                    </a>
                  )}
                  <form action={revokeCard}>
                    <input type="hidden" name="id" value={e.card_id} />
                    <button type="submit" className="w-full rounded-xl border border-[var(--danger)] px-3 py-2 text-sm text-[var(--danger)]">
                      ยกเลิกบัตร
                    </button>
                  </form>
                </>
              ) : (
                <form action={issueCard}>
                  <input type="hidden" name="employee_id" value={e.id} />
                  <button type="submit" className="w-full rounded-xl bg-[var(--brand)] px-3 py-2 text-sm font-medium text-white">
                    ออกบัตรพนักงาน
                  </button>
                </form>
              )
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
