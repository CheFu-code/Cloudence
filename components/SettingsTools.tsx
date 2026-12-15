"use client";

import Link from "next/link";
import { useWorkspaceFeatures } from "./WorkspacePlanProvider";
import { BarChart3, CreditCard, HeartPulse, Trash2, UserRound, UsersRound } from "lucide-react";
import { NavLinkPending } from "./NavLinkPending";

const groups = [
  {
    id: "file-settings",
    title: "Files and storage",
    items: [
      { href: "/storage-health", title: "Storage health", description: "Check your files for storage issues.", icon: HeartPulse },
      { href: "/trash", title: "Deleted files", description: "Review deleted files and recovery options for your plan.", icon: Trash2 },
      { href: "/insights", title: "Storage insights", description: "See how your storage is being used.", icon: BarChart3 },
      { href: "/shared-by-me", title: "Shared by me", description: "Manage recipients, shared folders and protected links.", icon: UsersRound },
    ],
  },
  {
    id: "account-settings",
    title: "Account and plan",
    items: [
      { href: "/account", title: "Your account", description: "View your account details and account options.", icon: UserRound },
      { href: "/pricing", title: "Storage plans", description: "Compare plans and manage subscriptions through Android.", icon: CreditCard },
    ],
  },
];

export function SettingsTools() {
  const features = useWorkspaceFeatures();
  return (
    <div className="grid w-full items-start gap-8 lg:grid-cols-2">
      {groups.map(group => (
        <section key={group.id} aria-labelledby={group.id}>
          <h2 id={group.id} className="mb-4 text-lg font-semibold text-slate-900">{group.title}</h2>
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {group.items.filter(item => (item.href !== "/trash" || features.recovery) && (item.href !== "/insights" || features.advancedInsights)).map(({ href, title, description, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-20 items-center gap-4 p-5 transition-colors hover:bg-teal-50 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-teal-700">
                  <Icon aria-hidden="true" className="size-5 shrink-0 text-teal-700" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">{title}</p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
                  </div>
                  <NavLinkPending />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
