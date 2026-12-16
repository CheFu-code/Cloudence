import React from "react";
import Link from "next/link";
import appPackage from "@/package.json";

interface BrandLogoProps {
  className?: string;
  showBadge?: boolean;
  href?: string;
  prefetch?: boolean | null;
}

export function BrandLogo({
  className = "",
  showBadge = false,
  href = "/",
  prefetch,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch ?? false}
      className={`group inline-flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 ${className}`}
    >
      <div className="relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 shadow-sm shadow-teal-900/10 transition-transform duration-200 group-hover:scale-105">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="size-5 text-white"
        >
          <g transform="translate(0 0.75)">
            <path
              d="M21.5 14.5C21.5 11.4624 19.0376 9 16 9C13.4357 9 11.2727 10.7582 10.6552 13.1257C8.5833 13.3857 7 15.1384 7 17.25C7 19.5972 8.90279 21.5 11.25 21.5H21C23.2091 21.5 25 19.7091 25 17.5C25 15.8924 23.9538 14.5292 22.4828 14.0729"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M16 11.75V18.75M16 18.75L13.5 16.25M16 18.75L18.5 16.25"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>

      <div className="flex flex-col">
        <div className="flex items-center gap-1.5">
          <span className="font-poppins text-lg font-semibold tracking-tight text-current transition-colors">
            Cloudence
          </span>
          {showBadge && (
            <span className="rounded border border-teal-200/60 bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-teal-700">
              v{appPackage.version}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
