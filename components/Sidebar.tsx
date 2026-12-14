import { WorkspaceNav } from "./WorkspaceNav";
import Image from "next/image";
import { avatarPlaceholderUrl } from "@/constants";
import { BrandLogo } from "@/components/landing/BrandLogo";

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

            <div className="hidden rounded-xl border border-teal-100 bg-teal-50/70 p-3 lg:block">
                <p className="text-xs font-medium text-teal-900">
                    A little more headspace.
                </p>
                <p className="mt-1 text-[11px] leading-5 text-teal-700/80">
                    Your files, right where you need them.
                </p>
            </div>

            <a
                href="https://myaccount.chefu.co.za/?utm_source=cloudence.chefu.co.za&utm_medium=web_app&utm_campaign=account_navigation&utm_content=sidebar_profile&utm_term=manage_account"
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
