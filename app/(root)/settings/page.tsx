import WorkspacePreferencesForm from "@/components/WorkspacePreferencesForm";

export default function SettingsPage() {
  return (
    <div className="page-container">
      <section className="w-full">
        <h1 className="h1">Workspace preferences</h1>
        <p className="mt-2 text-sm text-light-200">
          Choose how Cloudence displays files in this browser.
        </p>
      </section>
      <WorkspacePreferencesForm />
    </div>
  );
}
