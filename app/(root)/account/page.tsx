import AccountProfile from "@/components/account/AccountProfile";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { ArrowRight } from "lucide-react";
import { WorkspaceLink } from "@/components/WorkspaceLink";
import { redirect } from "next/navigation";

const links = [
    {
        href: "/pricing",
        title: "Storage plan",
        description:
            "Find the right amount of space for your files. Explore plans and pricing in Google Play.",
        action: "Explore storage plans",
        color: "bg-teal-50 text-teal-700",
    },
    {
        href: "/shared-access",
        title: "Shared access & team",
        description:
            "Keep track of the files you share and manage who can access them.",
        action: "Manage shared access",
        color: "bg-blue-50 text-blue-700",
    },
];

export default async function AccountPage() {
    const user = await getCurrentUser();
    if (!user) redirect("/sign-in");

    return (
        <div className="mx-auto w-full max-w-5xl pb-6">
            <header className="mb-8 sm:mb-10">
                <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                    Your account
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
                    Your personal details, storage, and the people you share
                    with.
                </p>
            </header>

            <AccountProfile
                fullName={user.fullName}
                email={user.email}
                avatar={user.avatar}
            />

            <section
                aria-labelledby="workspace-heading"
                className="mt-9 sm:mt-10"
            >
                <div className="mb-4">
                    <h2
                        id="workspace-heading"
                        className="text-lg font-semibold tracking-tight text-slate-900"
                    >
                        Your workspace
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Manage your storage and collaboration in Cloudence.
                    </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                    {links.map(
                        ({ href, title, description, action, color }) => (
                            <WorkspaceLink
                                key={href}
                                href={href}
                                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-teal-300 hover:bg-teal-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:p-6"
                            >
                                <h3 className="text-base font-semibold text-slate-900">
                                    {title}
                                </h3>
                                <p className="mb-6 mt-2 max-w-sm text-sm leading-6 text-slate-600">
                                    {description}
                                </p>
                                <span className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm font-semibold text-teal-800">
                                    {action}
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="size-4 shrink-0 transition-transform motion-safe:group-hover:translate-x-1"
                                    />
                                </span>
                            </WorkspaceLink>
                        ),
                    )}
                </div>
            </section>
        </div>
    );
}
