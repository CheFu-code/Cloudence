import { navLinks } from "@/constants";
import { getCurrentUser } from "@/lib/actions/user.actions";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import { LandingMobileMenu } from "./LandingMobileMenu";
import { LandingUploadButton } from "./LandingUploadButton";
import type { LandingUser } from "@/types/landing";

export async function LandingNavbar({
  user: providedUser,
}: { user?: LandingUser | null } = {}) {
  const user =
    providedUser !== undefined ? providedUser : await getCurrentUser();
  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4 pr-14 sm:h-20 lg:pr-0">
          <BrandLogo />
          <nav
            className="hidden items-center gap-6 lg:flex"
            aria-label="Main navigation"
          >
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 hover:text-teal-800"
              >
                {link.name}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-3.5 sm:flex">
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-700"
                >
                  <LayoutDashboard className="size-4" />
                  Dashboard
                </Link>
                <LandingUploadButton />
              </>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="px-3.5 py-2 text-sm font-semibold text-slate-700"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white"
                >
                  Get Started
                  <ArrowRight className="size-4" />
                </Link>
              </>
            )}
          </div>
          <Link
            href={user ? "/dashboard" : "/sign-in"}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-slate-700 sm:hidden"
          >
            {user ? "Dashboard" : "Sign In"}
          </Link>
        </div>
      </div>
      <LandingMobileMenu>
        <nav className="flex flex-col gap-2" aria-label="Mobile navigation">
          {navLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              className="rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              {link.name}
            </a>
          ))}
        </nav>
        <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
          {user?.fullName && (
            <p className="px-3 text-xs text-slate-500">
              Signed in as {user.fullName}
            </p>
          )}
          <Link
            href={user ? "/dashboard" : "/sign-up"}
            className="rounded-lg bg-teal-600 py-2.5 text-center text-sm text-white"
          >
            {user ? "Go to Workspace" : "Get Started Free"}
          </Link>
          {!user && (
            <Link
              href="/sign-in"
              className="rounded-lg bg-slate-100 py-2 text-center text-sm text-slate-700"
            >
              Sign In
            </Link>
          )}
        </div>
      </LandingMobileMenu>
    </header>
  );
}
