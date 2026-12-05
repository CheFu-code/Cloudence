import Link from "next/link";
import { getCurrentUser } from "@/lib/actions/user.actions";

const links = [
    {
        href: "/pricing",
        title: "Storage plan",
        description: "Compare plans and check current Google Play pricing.",
    },
    {
        href: "/shared-access",
        title: "Shared access & team",
        description: "Review files you own that are shared with collaborators.",
    },
    {
        href: "/notifications",
        title: "Notifications",
        description: "Manage storage and collaborator alert preferences.",
    },
    {
        href: "/settings",
        title: "Workspace preferences",
        description: "Choose your default file layout on this browser.",
    },
];

export default async function AccountPage() {
    const user = await getCurrentUser();

    return (
        <div className="page-container">
            <section className="w-full">
                <h1 className="h1">Account &amp; Workspace</h1>
                <p className="mt-2 text-sm text-light-200">
                    Manage your profile, storage plan and workspace settings.
                </p>
            </section>
            <section className="mt-6 w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-slate-900">
                    {user?.fullName ?? "Cloudence account"}
                </h2>
                <p className="mt-1 text-sm text-slate-600">{user?.email}</p>
            </section>
            <section className="mt-6 grid w-full gap-3 sm:grid-cols-2">
                {links.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-teal-500 hover:shadow-sm"
                    >
                        <h2 className="font-semibold text-slate-900">
                            {item.title}
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                            {item.description}
                        </p>
                    </Link>
                ))}
            </section>
        </div>
    );
}
