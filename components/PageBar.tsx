import Link from "next/link";
import type { ReactNode } from "react";
import Icon from "@/components/Icon";

// Sticky page title bar, same markup as mockup V.1.04.01 (.pagebar).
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
    <div className="pagebar">
      {back && (
        <Link href={back} aria-label="ย้อนกลับ" className="iconbtn">
          <Icon name="back" size={20} />
        </Link>
      )}
      <h1>{title}</h1>
      {right}
    </div>
  );
}
