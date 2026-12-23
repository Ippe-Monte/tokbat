import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";

async function joinCompany(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const code = String(formData.get("code") ?? "").trim();
  if (!code) redirect("/join?error=empty");

  const sql = getSql();
  const rows = await sql`
    select company_id, role from invite_codes
    where code = ${code}
      and revoked_at is null
      and (expires_at is null or expires_at > now())
    limit 1`;
  if (rows.length === 0) redirect("/join?error=invalid");

  await sql`
    update app_users
    set company_id = ${rows[0].company_id}, role = ${rows[0].role}
    where id = ${session.user.id}`;
  redirect("/");
}

export default function JoinPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <JoinContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function JoinContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <h1 className="text-xl font-semibold">เข้าร่วมองค์กร</h1>
      <p className="text-sm text-gray-600">กรอกรหัสเชิญที่ได้รับจากเจ้าของหรือผู้ดูแล</p>
      <form action={joinCompany} className="flex flex-col gap-3">
        <input
          name="code"
          placeholder="รหัสเชิญ"
          className="rounded-xl border border-gray-300 px-4 py-3"
          required
        />
        <button type="submit" className="rounded-xl bg-blue-600 px-4 py-3 font-medium text-white">
          เข้าร่วม
        </button>
      </form>
      {error && <p className="text-sm text-red-600">รหัสเชิญไม่ถูกต้องหรือหมดอายุ</p>}
    </main>
  );
}
