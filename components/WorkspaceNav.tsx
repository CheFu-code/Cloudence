"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { navItems } from "@/constants";
import { cn } from "@/lib/utils";
import { NavLinkPending } from "./NavLinkPending";
import { Settings, Star, Pin, UsersRound, Send } from "lucide-react";
import { useBookmarks } from "./BookmarkProvider";
import { folderHref } from "@/lib/folder-view";
import { folderColor } from "@/lib/folder-colors";

export function WorkspaceNav({ mobile = false }: { mobile?: boolean }) {
    const pathname = usePathname();
    const query = useSearchParams();
    const bookmarks = useBookmarks();
    return (
        <nav
            className={mobile ? "mobile-nav" : "sidebar-nav min-h-0 overflow-y-auto overscroll-contain"}
            aria-label="Workspace"
        >
            <ul
                className={
                    mobile ? "mobile-nav-list" : "flex flex-1 flex-col gap-1.5"
                }
            >
                {navItems.map(({ url, name, icon }) => (
                    <li key={url}>
                        <Link prefetch={false}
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
                            <span
                                className={
                                    mobile ? undefined : "hidden lg:block"
                                }
                            >
                                {name}
                            </span>
                            <NavLinkPending />
                        </Link>
                    </li>
                ))}
                <li>
                    <Link prefetch={false}
                        href="/starred"
                        aria-label="Starred files"
                        aria-current={
                            pathname === "/starred" ? "page" : undefined
                        }
                        className={cn(
                            mobile ? "mobile-nav-item" : "sidebar-nav-item",
                            pathname === "/starred" && "shad-active",
                        )}
                    >
                        <Star className="size-5 shrink-0" aria-hidden="true" />
                        <span
                            className={mobile ? undefined : "hidden lg:block"}
                        >
                            Starred
                        </span>
                        <NavLinkPending />
                    </Link>
                </li>
                <li>
                    <Link prefetch={false}
                        href="/shared-with-me"
                        aria-label="Shared with me"
                        aria-current={
                            pathname === "/shared-with-me" ? "page" : undefined
                        }
                        className={cn(
                            mobile ? "mobile-nav-item" : "sidebar-nav-item",
                            pathname === "/shared-with-me" && "shad-active",
                        )}
                    >
                        <UsersRound
                            className="size-5 shrink-0"
                            aria-hidden="true"
                        />
                        <span
                            className={mobile ? undefined : "hidden lg:block"}
                        >
                            Shared with me
                        </span>
                        <NavLinkPending />
                    </Link>
                </li>
                <li>
                    <Link prefetch={false} href="/shared-by-me" aria-label="Shared by me" aria-current={pathname === "/shared-by-me" ? "page" : undefined}
                        className={cn(mobile ? "mobile-nav-item" : "sidebar-nav-item", pathname === "/shared-by-me" && "shad-active")}>
                        <Send className="size-5 shrink-0" aria-hidden="true" />
                        <span className={mobile ? undefined : "hidden lg:block"}>Shared by me</span><NavLinkPending />
                    </Link>
                </li>
                {bookmarks.data && bookmarks.data.folders.length > 0 && (
                    <li className="min-w-0">
                        <p
                            className={cn(
                                "px-3 pb-1 pt-2 text-[10px] font-medium uppercase tracking-wider text-slate-400",
                                !mobile && "hidden lg:block",
                            )}
                        >
                            Pinned folders
                        </p>
                        <ul
                            className="space-y-0.5"
                            aria-label="Pinned folders"
                        >
                            {bookmarks.data.folders.slice(0, 5).map((folder) => (
                                <li key={folder.id}>
                                    <Link prefetch={false}
                                        href={folderHref(
                                            folder.section,
                                            "",
                                            folder.id,
                                        )}
                                        title={`${folder.name} · ${folder.section}`}
                                        aria-label={`Pinned folder ${folder.name} in ${folder.section}`}
                                        aria-current={
                                            pathname === `/${folder.section}` &&
                                            query.get("folder") === folder.id
                                                ? "page"
                                                : undefined
                                        }
                                        className={cn(
                                            mobile
                                                ? "mobile-nav-item"
                                                : "sidebar-nav-item",
                                            "!min-h-8 !py-1.5 !text-xs",
                                            pathname === `/${folder.section}` &&
                                                query.get("folder") ===
                                                    folder.id &&
                                                "shad-active",
                                        )}
                                    >
                                        <Pin
                                            className="size-3.5 shrink-0 text-teal-600"
                                            style={{
                                                color: folderColor(
                                                    folder.color,
                                                ),
                                            }}
                                            aria-hidden="true"
                                        />
                                        <span
                                            className={cn(
                                                "truncate",
                                                !mobile && "hidden lg:block",
                                            )}
                                        >
                                            {folder.name}
                                        </span>
                                        <NavLinkPending />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <Link prefetch={false}
                            href="/pinned-folders"
                            aria-label="View all pinned folders"
                            title="View all pinned folders"
                            aria-current={pathname === "/pinned-folders" ? "page" : undefined}
                            className={cn(
                                "mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-teal-700 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700",
                                !mobile && "max-lg:justify-center",
                            )}
                        >
                            <Pin className="size-3.5 shrink-0" aria-hidden="true" />
                            <span className={cn(!mobile && "hidden lg:block")}>View all pinned folders</span>
                            <NavLinkPending />
                        </Link>
                    </li>
                )}
                <li>
                    <Link prefetch={false}
                        href="/settings"
                        aria-label="Settings"
                        aria-current={
                            pathname === "/settings" ? "page" : undefined
                        }
                        className={cn(
                            mobile ? "mobile-nav-item" : "sidebar-nav-item",
                            pathname === "/settings" && "shad-active",
                        )}
                    >
                        <Settings
                            className="size-5 shrink-0"
                            aria-hidden="true"
                        />
                        <span
                            className={mobile ? undefined : "hidden lg:block"}
                        >
                            Settings
                        </span>
                        <NavLinkPending />
                    </Link>
                </li>
            </ul>
        </nav>
    );
}
