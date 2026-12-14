import { WorkspaceNav } from "./WorkspaceNav";
import Image from "next/image";
import { avatarPlaceholderUrl } from "@/constants";
import { BrandLogo } from "@/components/landing/BrandLogo";
import { accountProfileUrl } from "@/lib/account-app";
import { SidebarTip } from "./SidebarTip";

interface Props {
    fullName: string;
    avatar: string;
    email: string;
}

const Sidebar = ({ fullName, avatar, email }: Props) => {
    return (
        <aside className="sidebar">
            <BrandLogo href="/dashboard" className="text-light-100" />

            <WorkspaceNav />

            <SidebarTip title={
                <p className="text-xs font-medium text-teal-900">
                    A little more headspace.
                </p>
            }>
                <p className="mt-1 text-[11px] leading-5 text-teal-700/80">
                    Your files, right where you need them.
                </p>
            </SidebarTip>

            <a
                href={accountProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sidebar-user-info"
            >
                <Image
                    src={avatar || avatarPlaceholderUrl}
                    alt="Avatar"
                    width={44}
                    height={44}
                    className="sidebar-user-avatar"
                />
                <div className="hidden min-w-0 lg:block">
                    <p className="subtitle-2 truncate capitalize">{fullName}</p>
                    <p className="caption truncate">{email}</p>
                </div>
            </a>
        </aside>
    );
};
export default Sidebar;
