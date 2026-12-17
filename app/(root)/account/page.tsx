import AccountProfile from "@/components/account/AccountProfile";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { ChevronRight, HardDrive, UsersRound } from "lucide-react";
import { WorkspaceLink } from "@/components/WorkspaceLink";
import { redirect } from "next/navigation";
import { SoundToggle } from "@/components/SoundToggle";

const links = [
  {
    href: "/pricing",
    title: "Storage plan",
    description: "Compare storage plans and pricing in Google Play.",
    icon: HardDrive,
  },
  {
    href: "/shared-access",
    title: "Shared access & team",
    description: "Manage the people who can access your files.",
    icon: UsersRound,
  },
];

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  return (
    <div className="mx-auto w-full max-w-4xl pb-4">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Your account
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Your profile, storage, and shared access.
        </p>
      </header>

      <AccountProfile
        fullName={user.fullName}
        email={user.email}
        avatar={user.avatar}
      />

      <section
        aria-labelledby="preferences-heading"
        className="mt-8"
      >
        <div className="mb-2">
          <h2
            id="preferences-heading"
            className="text-xs font-semibold text-slate-500"
          >
            Preferences
          </h2>
        </div>
        <div className="flex min-h-16 items-center justify-between gap-3 px-1 py-3 sm:gap-4 sm:px-2">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-slate-900">
              Sound effects
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Turn interface sound effects on or off.
            </p>
          </div>
          <SoundToggle />
        </div>
      </section>

      <section aria-labelledby="workspace-heading" className="mt-8">
        <div className="mb-2">
          <h2
            id="workspace-heading"
            className="text-xs font-semibold text-slate-500"
          >
            Your workspace
          </h2>
        </div>
        <ul className="space-y-1">
          {links.map(({ href, title, description, icon: Icon }) => (
            <li key={href}>
              <WorkspaceLink
                href={href}
                className="group flex min-h-16 items-center gap-3 px-1 py-3 transition-colors hover:bg-slate-100/70 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-teal-600 sm:gap-4 sm:px-2"
              >
                <Icon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-teal-700"
                  strokeWidth={1.75}
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-medium text-slate-900 group-hover:text-teal-800">
                    {title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">
                    {description}
                  </p>
                </div>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-slate-400 group-hover:text-teal-700"
                />
              </WorkspaceLink>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
