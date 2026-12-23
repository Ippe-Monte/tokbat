import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import { issueCard, revokeCard } from "@/app/actions";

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
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const sql = getSql();
  const me = (await sql`
    select company_id, role from app_users where id = ${session.user.id}`)[0];
  if (!me?.company_id) redirect("/settings");
  if (!["owner", "admin", "manager"].includes(me.role)) redirect("/");

  const employees = await sql`
    select e.id, e.emp_no, e.full_name, e.position, e.status,
           c.id as card_id, c.qr_token
    from employees e
    left join employee_cards c on c.employee_id = e.id and c.revoked_at is null
    where e.company_id = ${me.company_id}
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
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">พนักงาน</h1>
        <Link href="/" className="text-sm text-blue-600">กลับหน้าแรก</Link>
      </header>

      {error && ERRORS[error] && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{ERRORS[error]}</p>
      )}

      {items.length === 0 && <p className="text-sm text-gray-500">ยังไม่มีพนักงาน</p>}

      <ul className="flex flex-col gap-3">
        {items.map((e) => (
          <li key={e.id} className="flex flex-col gap-2 rounded-2xl border border-gray-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{e.full_name}</p>
                <p className="text-xs text-gray-600">{e.emp_no} · {e.status === "active" ? "กำลังทำงาน" : "ลาออกแล้ว"}</p>
              </div>
            </div>
            {e.status === "active" && (
              e.qr ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.qr} alt={`QR ${e.emp_no}`} width={140} height={140} className="mx-auto" />
                  <form action={revokeCard}>
                    <input type="hidden" name="id" value={e.card_id} />
                    <button type="submit" className="w-full rounded-xl border border-red-300 px-3 py-2 text-sm text-red-600">
                      ยกเลิกบัตร
                    </button>
                  </form>
                </>
              ) : (
                <form action={issueCard}>
                  <input type="hidden" name="employee_id" value={e.id} />
                  <button type="submit" className="w-full rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white">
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
