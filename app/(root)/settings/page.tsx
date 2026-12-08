import { SettingsTools } from "@/components/SettingsTools";

export default function SettingsPage() {
    return (
        <div className="page-container">
            <section className="w-full">
                <h1 className="h1">Settings</h1>
                <p className="mt-2 text-sm text-light-200">
                    Manage your files, storage, and account.
                    
                </p>
            </section>
            <SettingsTools />
        </div>
    );
}
