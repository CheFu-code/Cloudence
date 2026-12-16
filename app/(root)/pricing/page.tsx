import PricingPlans from "@/components/PricingPlans";
import { getWorkspaceEntitlement } from "@/lib/server-workspace-entitlement";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";

export default async function PricingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const entitlement = await getWorkspaceEntitlement();
  return (
    <div className="page-container">
      <h1 className="sr-only">Pricing</h1>
      <PricingPlans currentPlan={entitlement?.plan} isAuthenticated />
    </div>
  );
}
