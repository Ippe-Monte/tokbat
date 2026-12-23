import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { getSql } from "@/lib/db";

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
    select c.name as company_name, u.role
    from app_users u
    left join companies c on c.id = u.company_id
    where u.id = ${session.user.id}`;
  const me = rows[0];
  if (!me?.company_name) redirect("/join");

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <h1 className="text-xl font-semibold">{me.company_name}</h1>
      <p className="text-sm text-gray-600">บทบาท: {me.role}</p>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button type="submit" className="rounded-xl border border-gray-300 px-4 py-2 text-sm">
          ออกจากระบบ
        </button>
      </form>
    </main>
  );
}
