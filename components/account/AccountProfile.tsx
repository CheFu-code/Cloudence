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
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
        >
            <div className="flex flex-col gap-6 p-5 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-50 text-xl font-medium text-teal-800 sm:size-20 sm:text-2xl">
                        {avatar && !avatar.includes("avatar-placeholder") ? (
                            <Image
                                src={avatar}
                                alt=""
                                width={80}
                                height={80}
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
                            className="break-words text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl"
                        >
                            {fullName}
                        </h2>
                        <p className="mt-1 break-all text-sm text-slate-600">
                            {email}
                        </p>
                    </div>
                </div>
                <a
                    href={accountAppUrl("/")}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Manage your account (opens in a new tab)"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full border border-slate-300 px-5 text-sm font-semibold text-teal-800 transition-colors hover:border-teal-700 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                    Manage account
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                </a>
            </div>
            <div className="border-t border-slate-100 p-5 sm:px-7">
                <h3 className="text-sm font-semibold text-slate-900">
                    Account details
                </h3>
                <dl className="mt-4 grid gap-5 sm:grid-cols-2 sm:gap-8">
                    <div className="min-w-0">
                        <dt className="text-xs text-slate-500">Full name</dt>
                        <dd className="mt-1.5 break-words text-sm font-medium text-slate-800">
                            {fullName}
                        </dd>
                    </div>
                    <div className="min-w-0">
                        <dt className="text-xs text-slate-500">
                            Email address
                        </dt>
                        <dd className="mt-1.5 break-all text-sm font-medium text-slate-800">
                            {email}
                        </dd>
                    </div>
                </dl>
               
            </div>
        </section>
    );
}
