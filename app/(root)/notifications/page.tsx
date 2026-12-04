import NotificationPreferencesForm from "@/components/NotificationPreferencesForm";
import { getNotificationPreferences } from "@/lib/actions/library.actions";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const preferences = await getNotificationPreferences();
  return (
    <div className="page-container">
      <section className="w-full">
        <h1 className="h1">Notifications &amp; Alerts</h1>
        <p className="mt-2 text-sm text-light-200">
          Choose which workspace updates you want to receive.
        </p>
      </section>
      <NotificationPreferencesForm initialPreferences={preferences} />
    </div>
  );
}
