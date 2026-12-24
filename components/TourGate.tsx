import { auth } from "@/auth";
import { getSql } from "@/lib/db";
import OnboardingTour from "@/components/OnboardingTour";

// Shows the first-run tour on any page until the user finishes or skips it.
export default async function TourGate() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const row = (await getSql()`
    select onboarded_at, company_id from app_users where id = ${session.user.id}`)[0];
  if (!row || row.onboarded_at) return null;
  return <OnboardingTour next={row.company_id ? "/" : "/settings"} />;
}
