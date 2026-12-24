import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getMe, MANAGE_ROLES } from "@/lib/me";

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <Landing />
    </Suspense>
  );
}

// Landing page by role (mockup): managers and owners start at the scanner, employees at their card.
async function Landing() {
  const me = await getMe();
  redirect(MANAGE_ROLES.includes(me.role) ? "/kiosk" : "/mycard");
  return null;
}
