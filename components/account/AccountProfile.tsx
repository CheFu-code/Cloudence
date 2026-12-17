import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { accountAppUrl } from "@/lib/account-app";

export default function AccountProfile({
  fullName,
  email,
  avatar,
}: {
  fullName: string;
  email: string;
  avatar: string;
}) {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <section
      aria-labelledby="profile-heading"
      className="grid items-center gap-4 border-b border-slate-200 pb-6 sm:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-100 text-base font-medium text-teal-800">
          {avatar && !avatar.includes("avatar-placeholder") ? (
            <Image
              src={avatar}
              alt=""
              width={48}
              height={48}
              unoptimized
              className="size-full object-cover"
            />
          ) : (
            <span aria-hidden="true">{initials || "C"}</span>
          )}
        </div>
        <div className="min-w-0">
          <h2
            id="profile-heading"
            className="break-words text-base font-semibold text-slate-900"
          >
            {fullName}
          </h2>
          <p className="mt-0.5 break-all text-xs leading-5 text-slate-500">
            {email}
          </p>
        </div>
      </div>
      <a
        href={accountAppUrl("/")}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Manage your account (opens in a new tab)"
        className="ml-[60px] inline-flex min-h-9 items-center justify-center gap-1.5 justify-self-start rounded-lg border border-slate-300 px-3 text-xs font-medium text-teal-800 transition-colors hover:border-teal-700 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:ml-0"
      >
        Manage account
        <ArrowUpRight aria-hidden="true" className="size-3.5" />
      </a>
    </section>
  );
}
