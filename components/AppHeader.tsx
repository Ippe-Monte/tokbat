import Link from "next/link";
import { auth } from "@/auth";
import Icon from "@/components/Icon";

// Top header, same markup as mockup V.1.04.01 (.hdr). Shown only when signed in.
export default async function AppHeader() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const initial = (session.user.name ?? session.user.email ?? "?").trim().charAt(0).toUpperCase();
  return (
    <header className="hdr">
      <div className="brandmini">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.jpg" alt="" />
        <div>
          <b>ตอกบัตร</b>
          <small>TokBat by Monte</small>
        </div>
      </div>
      <button type="button" className="iconbtn" aria-label="การแจ้งเตือน">
        <Icon name="bell" size={18} />
      </button>
      <Link href="/settings" className="avatar" aria-label="ตั้งค่า">
        {initial}
      </Link>
    </header>
  );
}
