import Link from "next/link";
import { PLAY_STORE_URL } from "@/lib/landing-content";
import type { LandingUser } from "@/types/landing";

export function CTASection({ user = null }: { user?: LandingUser | null }) {
  return (
    <section className="border-t border-teal-100 bg-teal-50 py-16 sm:py-20">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-5 sm:px-6 lg:flex-row lg:items-center lg:gap-16 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-poppins text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Keep your next project together.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-700">
            Get started free on the web. Take your workspace with you in
            Cloudence for Android.
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-3 sm:flex-row lg:flex-col lg:items-stretch">
          <Link
            href={user ? "/dashboard" : "/sign-up"}
            className="inline-flex min-h-12 items-center justify-center rounded-lg bg-teal-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
          >
            {user ? "Open your workspace" : "Create a free account"}
          </Link>
          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center px-3 text-sm font-medium text-teal-900 underline underline-offset-4 hover:text-teal-700"
          >
            Get the Android app
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
