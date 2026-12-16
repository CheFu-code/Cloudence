"use client";

import { WorkspaceLink } from "./WorkspaceLink";
import { useWorkspaceFeatures } from "./WorkspacePlanProvider";
import { BarChart3, ChevronRight, CreditCard, HeartPulse, Trash2, UserRound, UsersRound } from "lucide-react";
import { NavLinkPending } from "./NavLinkPending";

const groups = [
  {
    id: "file-settings",
    title: "Files and storage",
    items: [
      { href: "/storage-health", title: "Storage health", description: "Check for issues with your files.", icon: HeartPulse },
      { href: "/trash", title: "Deleted files", description: "Review and recover deleted files.", icon: Trash2 },
      { href: "/insights", title: "Storage insights", description: "Explore your storage usage.", icon: BarChart3 },
      { href: "/shared-by-me", title: "Shared by me", description: "Manage people and shared links.", icon: UsersRound },
    ],
  },
  {
    id: "account-settings",
    title: "Account and plan",
    items: [
      { href: "/account", title: "Your account", description: "Personal details and account options.", icon: UserRound },
      { href: "/pricing", title: "Storage plans", description: "Compare plans. Subscribe on Android.", icon: CreditCard },
    ],
  },
];

export function SettingsTools() {
  const features = useWorkspaceFeatures();
  return (
    <div className="grid w-full items-start gap-4 md:grid-cols-2">
      {groups.map(group => (
        <section key={group.id} aria-labelledby={group.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <h2 id={group.id} className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-500">{group.title}</h2>
          <ul className="divide-y divide-slate-100">
            {group.items.filter(item => (item.href !== "/trash" || features.recovery) && (item.href !== "/insights" || features.advancedInsights)).map(({ href, title, description, icon: Icon }) => (
              <li key={href}>
                <WorkspaceLink href={href} className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-teal-700">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">{title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">{description}</p>
                  </div>
                  <NavLinkPending />
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-slate-400 group-hover:text-teal-700" />
                </WorkspaceLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
