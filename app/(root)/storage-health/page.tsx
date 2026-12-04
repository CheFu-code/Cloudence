import StorageHealthView from "@/components/StorageHealthView";
import { getStorageHealth } from "@/lib/actions/library.actions";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";

export default async function StorageHealthPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const report = await getStorageHealth();
  return (
    <div className="page-container">
      <section className="w-full">
        <h1 className="h1">Storage Health Center</h1>
        <p className="mt-2 text-sm text-light-200">
          Review possible space savings safely. You decide what stays.
        </p>
      </section>
      <StorageHealthView report={report} />
    </div>
  );
}
