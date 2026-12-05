import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { getCurrentUser } from "@/lib/actions/user.actions";
import type { LandingUser } from "@/types/landing";

export async function HeroSection({
  user: providedUser,
}: { user?: LandingUser | null } = {}) {
  const user =
    providedUser !== undefined ? providedUser : await getCurrentUser();
  return (
    <section className="bg-white pb-12 pt-14 sm:pb-16 sm:pt-20 lg:pb-20 lg:pt-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-16">
          <h1 className="max-w-3xl font-poppins text-4xl font-semibold leading-[1.14] tracking-[-0.035em] text-slate-900 sm:text-5xl lg:col-span-7 lg:text-6xl">
            Your files, wherever the day takes you.
          </h1>
          <div className="max-w-xl lg:col-span-5">
            <p className="text-base leading-8 text-slate-600 sm:text-lg">
              Keep documents, photos, and media in one workspace. Organise them
              on the web, open them on Android, and choose who you share them
              with.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                href={user ? "/dashboard" : "/sign-up"}
                className="inline-flex min-h-12 items-center justify-center rounded-lg bg-teal-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
              >
                {user ? "Open your workspace" : "Get started free"}
              </Link>
              <a
                href="#interactive-demo"
                className="inline-flex min-h-12 items-center gap-2 text-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-teal-800"
              >
                Explore the workspace{" "}
                <ArrowDown aria-hidden="true" className="size-4" />
              </a>
            </div>
            <p className="mt-5 text-sm leading-6 text-slate-600">
              Get started free. Use the same account on web and Android.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
