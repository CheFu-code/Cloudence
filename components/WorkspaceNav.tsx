"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { navItems } from "@/constants";
import { cn } from "@/lib/utils";
import { NavLinkPending } from "./NavLinkPending";
import {
  BarChart3,
  CreditCard,
  HeartPulse,
  Settings,
  Trash2,
  UsersRound,
} from "lucide-react";

export function WorkspaceNav({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  const tools = [
    { name: "Storage health", url: "/storage-health", icon: HeartPulse },
    { name: "Deleted files", url: "/trash", icon: Trash2 },
    { name: "Storage insights", url: "/insights", icon: BarChart3 },
    { name: "Shared access", url: "/shared-access", icon: UsersRound },
    { name: "Account & settings", url: "/account", icon: Settings },
    { name: "Pricing", url: "/pricing", icon: CreditCard },
  ];
  return (
    <nav
      className={mobile ? "mobile-nav" : "sidebar-nav"}
      aria-label="Workspace"
    >
      <ul className={mobile ? "mobile-nav-list" : "flex flex-1 flex-col gap-6"}>
        {navItems.map(({ url, name, icon }) => (
          <li key={url}>
            <Link
              href={url}
              aria-current={pathname === url ? "page" : undefined}
              className={cn(
                mobile ? "mobile-nav-item" : "sidebar-nav-item",
                pathname === url && "shad-active",
              )}
            >
              <Image
                src={icon}
                alt=""
                width={24}
                height={24}
                className={cn(
                  "nav-icon",
                  pathname === url && "nav-icon-active",
                )}
              />
              <span className={mobile ? undefined : "hidden lg:block"}>
                {name}
              </span>
              <NavLinkPending />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mb-2 mt-7 px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-light-200">
        Tools
      </p>
      <ul className={mobile ? "mobile-nav-list" : "flex flex-col gap-3"}>
        {tools.map(({ url, name, icon: Icon }) => (
          <li key={url}>
            <Link
              href={url}
              aria-current={pathname === url ? "page" : undefined}
              className={cn(
                mobile ? "mobile-nav-item" : "sidebar-nav-item",
                pathname === url && "shad-active",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className={mobile ? undefined : "hidden lg:block"}>
                {name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
