import Link from "next/link";
import type { ReactNode } from "react";
import Icon from "@/components/Icon";

// Sticky page title bar (mockup): optional back button, title, right-side actions.
export default function PageBar({
  title,
  back,
  right,
}: {
  title: string;
  back?: string;
  right?: ReactNode;
}) {
  return (
    <div className="sticky top-[60px] z-20 flex h-12 items-center gap-2 bg-[var(--bg)] px-3.5">
      {back && (
        <Link href={back} aria-label="ย้อนกลับ"
          className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-[var(--gray-soft)]">
          <Icon name="back" size={20} />
        </Link>
      )}
      <h1 className="min-w-0 flex-1 truncate text-[19px] font-bold">{title}</h1>
      {right}
    </div>
  );
}
