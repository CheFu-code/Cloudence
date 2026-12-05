import WorkspacePreferencesForm from "@/components/WorkspacePreferencesForm";
import { SettingsTools } from "@/components/SettingsTools";

export default function SettingsPage() {
  return (
    <div className="page-container">
      <section className="w-full">
        <h1 className="h1">Settings</h1>
        <p className="mt-2 text-sm text-light-200">
          Manage your files, storage, account, and workspace preferences.
        </p>
      </section>
      <SettingsTools />
      <section className="w-full" aria-labelledby="workspace-preferences-heading">
        <h2 id="workspace-preferences-heading" className="mb-4 text-lg font-semibold text-slate-900">Workspace preferences</h2>
        <WorkspacePreferencesForm />
      </section>
    </div>
  );
}
