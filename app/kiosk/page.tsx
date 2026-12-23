import { Suspense } from "react";
import Link from "next/link";
import { getMe, MANAGE_ROLES } from "@/lib/me";
import { redirect } from "next/navigation";
import KioskScanner from "@/components/KioskScanner";

export default function KioskPage() {
  return (
    <Suspense fallback={null}>
      <KioskGate />
    </Suspense>
  );
}

async function KioskGate() {
  const me = await getMe();
  if (!MANAGE_ROLES.includes(me.role)) redirect("/");
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">ลงเวลา</h1>
        <Link href="/" className="text-sm text-blue-600">กลับหน้าแรก</Link>
      </header>
      <KioskScanner />
    </main>
  );
}
