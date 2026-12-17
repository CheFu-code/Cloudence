"use client";

import { WorkspaceLink } from "./WorkspaceLink";
import { useWorkspaceFeatures } from "./WorkspacePlanProvider";
import { BarChart3, ChevronRight, CreditCard, HeartPulse, Trash2 } from "lucide-react";
import { NavLinkPending } from "./NavLinkPending";

const items = [
  { href: "/storage-health", title: "Storage health", description: "Check for issues with your files.", icon: HeartPulse },
  { href: "/trash", title: "Deleted files", description: "Review and recover deleted files.", icon: Trash2 },
  { href: "/insights", title: "Storage insights", description: "Explore your storage usage.", icon: BarChart3 },
  { href: "/pricing", title: "Storage plans", description: "Compare plans. Subscribe on Android.", icon: CreditCard },
];

export function SettingsTools() {
  const features = useWorkspaceFeatures();
  return (
    <ul className="w-full space-y-0.5">
      {items.filter(item => (item.href !== "/trash" || features.recovery) && (item.href !== "/insights" || features.advancedInsights)).map(({ href, title, description, icon: Icon }) => (
        <li key={href}>
          <WorkspaceLink href={href} className="group flex min-h-14 items-center gap-3 px-1 py-2 transition-colors hover:bg-slate-100/70 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-teal-700 sm:gap-4 sm:px-2">
            <Icon aria-hidden="true" className="size-5 shrink-0 text-teal-700" strokeWidth={1.75} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">{title}</p>
              <p className="mt-0.5 text-xs leading-5 text-slate-500">{description}</p>
            </div>
            <NavLinkPending />
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-slate-400 group-hover:text-teal-700" />
          </WorkspaceLink>
        </li>
      ))}
    </ul>
  );
}
