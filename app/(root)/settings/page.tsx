import { SettingsTools } from "@/components/SettingsTools";

export default function SettingsPage() {
    return (
        <div className="w-full max-w-5xl space-y-5">
            <header>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
                <p className="mt-1 text-sm text-slate-500">
                    Manage your storage, sharing, and account.
                </p>
            </header>
            <SettingsTools />
        </div>
    );
}
