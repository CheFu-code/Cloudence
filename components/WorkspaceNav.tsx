"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
    Clapperboard,
    FileText,
    FolderClosed,
    FolderSearch,
    Images,
    LayoutDashboard,
    Pin,
    Send,
    Settings,
    Shapes,
    Star,
    UsersRound,
    type LucideIcon,
} from "lucide-react";
import { navItems } from "@/constants";
import { cn } from "@/lib/utils";
import { folderHref } from "@/lib/folder-view";
import { folderColor } from "@/lib/folder-colors";
import { NavLinkPending } from "./NavLinkPending";
import { useBookmarks } from "./BookmarkProvider";
import { WorkspaceNavHighlight } from "./WorkspaceNavHighlight";
import { WorkspaceLink } from "./WorkspaceLink";

const fileIcons: Record<string, LucideIcon> = {
    "/documents": FileText,
    "/images": Images,
    "/media": Clapperboard,
    "/others": Shapes,
};

function NavItem({
    href,
    label,
    icon: Icon,
    active,
    current = active,
    mobile,
    compact,
    color,
}: {
    href: string;
    label: string;
    icon: LucideIcon;
    active: boolean;
    current?: boolean;
    mobile: boolean;
    compact?: boolean;
    color?: string;
}) {
    return (
        <WorkspaceLink
            href={href}
            title={label}
            aria-label={label}
            aria-current={current ? "page" : undefined}
            className={cn(
                mobile ? "mobile-nav-item" : "sidebar-nav-item",
                "workspace-nav-link",
                compact && "workspace-nav-link-compact",
                active && "shad-active",
            )}
        >
            <Icon
                className={cn("shrink-0", compact ? "size-3.5" : "size-[18px]")}
                style={color ? { color } : undefined}
                aria-hidden="true"
            />
            <span
                className={cn(
                    "min-w-0 flex-1 truncate",
                    !mobile && "hidden lg:block",
                )}
            >
                {label}
            </span>
            <NavLinkPending />
        </WorkspaceLink>
    );
}

function GroupLabel({
    label,
    count,
    mobile,
}: {
    label: string;
    count?: number;
    mobile: boolean;
}) {
    return (
        <p
            className={cn("workspace-nav-heading", !mobile && "max-lg:sr-only")}
            aria-hidden="true"
        >
            <span>{label}</span>
            {count !== undefined && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] tabular-nums tracking-normal text-slate-500">
                    {count}
                </span>
            )}
        </p>
    );
}

export function WorkspaceNav({ mobile = false }: { mobile?: boolean }) {
    const pathname = usePathname();
    const query = useSearchParams();
    const bookmarks = useBookmarks();
    const pinned = bookmarks.data?.folders || [];
    const folderId = query.get("folder");

    const navigation = (
        <nav
            className={cn(
                "workspace-navigation",
                mobile ? "mobile-nav" : "sidebar-nav",
            )}
            aria-label="Workspace"
        >
            <div className="workspace-nav-scroll">
                <ul className="space-y-1" aria-label="Quick access">
                    <li>
                        <NavItem
                            href="/dashboard"
                            label="Dashboard"
                            icon={LayoutDashboard}
                            active={pathname === "/dashboard"}
                            mobile={mobile}
                        />
                    </li>
                    <li>
                        <NavItem
                            href="/starred"
                            label="Starred"
                            icon={Star}
                            active={pathname === "/starred"}
                            mobile={mobile}
                        />
                    </li>
                </ul>

                <div
                    className="workspace-nav-group"
                    role="group"
                    aria-label="Files"
                >
                    <GroupLabel label="Files" mobile={mobile} />
                    <ul className="space-y-1">
                        {navItems
                            .filter((item) => item.url !== "/dashboard")
                            .map((item) => (
                                <li key={item.url}>
                                    <NavItem
                                        href={item.url}
                                        label={item.name}
                                        icon={
                                            fileIcons[item.url] || FolderClosed
                                        }
                                        active={pathname === item.url}
                                        current={
                                            pathname === item.url && !folderId
                                        }
                                        mobile={mobile}
                                    />
                                </li>
                            ))}
                    </ul>
                </div>

                <div
                    className="workspace-nav-group"
                    role="group"
                    aria-label="Sharing"
                >
                    <GroupLabel label="Sharing" mobile={mobile} />
                    <ul className="space-y-1">
                        <li>
                            <NavItem
                                href="/shared-with-me"
                                label="Shared with me"
                                icon={UsersRound}
                                active={pathname === "/shared-with-me"}
                                mobile={mobile}
                            />
                        </li>
                        <li>
                            <NavItem
                                href="/shared-by-me"
                                label="Shared by me"
                                icon={Send}
                                active={pathname === "/shared-by-me"}
                                mobile={mobile}
                            />
                        </li>
                    </ul>
                </div>

                {pinned.length > 0 && (
                    <div
                        className="workspace-nav-group"
                        role="group"
                        aria-label="Pinned folders"
                    >
                        <GroupLabel
                            label="Pinned folders"
                            count={pinned.length}
                            mobile={mobile}
                        />
                        <ul className="space-y-0.5">
                            {pinned.slice(0, 5).map((folder) => (
                                <li key={folder.id}>
                                    <NavItem
                                        href={folderHref(
                                            folder.section,
                                            "",
                                            folder.id,
                                        )}
                                        label={folder.name}
                                        icon={Pin}
                                        active={
                                            pathname === `/${folder.section}` &&
                                            folderId === folder.id
                                        }
                                        color={folderColor(folder.color)}
                                        mobile={mobile}
                                        compact
                                    />
                                </li>
                            ))}
                            {pinned.length > 5 && (
                                <li>
                                    <NavItem
                                        href="/pinned-folders"
                                        label="View all pinned folders"
                                        icon={FolderSearch}
                                        active={pathname === "/pinned-folders"}
                                        mobile={mobile}
                                        compact
                                    />
                                </li>
                            )}
                        </ul>
                    </div>
                )}
            </div>

            <div className="workspace-nav-footer">
                <NavItem
                    href="/settings"
                    label="Settings"
                    icon={Settings}
                    active={pathname === "/settings"}
                    mobile={mobile}
                />
            </div>
        </nav>
    );
    return <WorkspaceNavHighlight>{navigation}</WorkspaceNavHighlight>;
}
