import Image from "next/image";
import { avatarPlaceholderUrl } from "@/constants";
import { BrandLogo } from "@/components/landing/BrandLogo";
import { MobileMenuShell } from "./MobileMenuShell";
import { WorkspaceNav } from "./WorkspaceNav";
import FileUploader from "./FileUploader";
import { LogoutButton } from "./LogoutButton";
import Search from './Search';
import { SoundToggle } from "./SoundToggle";
interface Props {
  fullName: string;
  avatar: string;
  email: string;
}
export default function MobileNavigation({ fullName, avatar, email }: Props) {
  return (
    <><header className="mobile-header">
      <BrandLogo href="/dashboard" prefetch={false} className="text-light-100" />
      <div className="flex items-center gap-2">
      <FileUploader className="!h-9 !gap-1.5 !px-3 !text-xs" />
      <MobileMenuShell
        title={
          <>
            <div className="header-user">
              <Image
                src={avatar || avatarPlaceholderUrl}
                alt="Avatar"
                width={32}
                height={32}
                className="header-user-avatar"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold capitalize">{fullName}</p>
                <p className="truncate text-[11px] font-normal">{email}</p>
              </div>
            </div>
          </>
        }
      >
        <div className="flex items-center justify-between px-3 pb-1 text-xs text-slate-500"><span>Sound effects</span><SoundToggle /></div>
        <WorkspaceNav mobile />
        <hr className="my-3 border-light-200/20" />
        <div className="flex flex-col gap-2 pb-2">
          <FileUploader />
          <LogoutButton mobile />
        </div>
      </MobileMenuShell>
      </div>
    </header><div className="px-4 pb-3 sm:hidden"><Search /></div></>
  );
}
