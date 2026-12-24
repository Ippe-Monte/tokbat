import Link from "next/link";
import { auth } from "@/auth";
import Icon from "@/components/Icon";

// Top header (mockup): brand mark, bell and avatar. Shown only when signed in.
export default async function AppHeader() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const initial = (session.user.name ?? session.user.email ?? "?").trim().charAt(0).toUpperCase();
  return (
    <header className="sticky top-0 z-30 flex h-[60px] items-center gap-2 border-b border-[var(--line)] bg-[var(--card)] px-3.5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.jpg" alt="" width={34} height={34} className="h-[34px] w-[34px] flex-none rounded-[10px] object-cover" />
        <div className="min-w-0">
          <b className="block text-[15px] leading-tight">ตอกบัตร</b>
          <small className="block whitespace-nowrap text-[11px] text-[var(--muted)]">TokBat by Monte</small>
        </div>
      </div>
      <button type="button" aria-label="การแจ้งเตือน"
        className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-[var(--gray-soft)] text-[var(--ink)]">
        <Icon name="bell" size={18} />
      </button>
      <Link href="/settings" aria-label="ตั้งค่า"
        className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[var(--brand-soft)] font-bold text-[var(--brand)]">
        {initial}
      </Link>
    </header>
  );
}
