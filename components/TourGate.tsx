import { auth } from "@/auth";
import { getUserRow } from "@/lib/userRow";
import OnboardingTour from "@/components/OnboardingTour";

// Shows the first-run tour on any page until the user finishes or skips it.
export default async function TourGate() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const row = await getUserRow(session.user.id);
  if (!row || row.onboarded_at) return null;
  return <OnboardingTour next={row.company_id ? "/" : "/settings"} />;
}
