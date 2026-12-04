import PricingPlans from "@/components/PricingPlans";
import { getTotalSpaceUsed } from "@/lib/actions/file.actions";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";

export default async function PricingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const usage = await getTotalSpaceUsed();
  return (
    <div className="page-container">
      <h1 className="sr-only">Pricing</h1>
      <PricingPlans currentPlan={usage.plan} isAuthenticated />
    </div>
  );
}
