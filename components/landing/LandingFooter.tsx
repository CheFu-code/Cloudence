import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import { PLAY_STORE_URL } from "@/lib/landing-content";

export function LandingFooter() {
  return (
    <footer className="bg-slate-950 py-14 text-sm text-slate-300 sm:py-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-5 lg:gap-10">
          <div className="col-span-2">
            <BrandLogo className="text-white" />
            <p className="mt-5 max-w-sm text-sm leading-7 text-slate-300">
              A home for your documents, photos, and media. Available on the web
              and Android, from CHEFU TECHNOLOGIES (Pty) Ltd.
            </p>
          </div>
          <div>
            <h2 className="mb-4 text-sm font-semibold text-white">Explore</h2>
            <ul className="space-y-3">
              <li>
                <Link href="/#interactive-demo" className="hover:text-white">
                  Workspace demo
                </Link>
              </li>
              <li>
                <Link href="/#features" className="hover:text-white">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/#storage" className="hover:text-white">
                  Storage and file limits
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="hover:text-white">
                  Storage plans
                </Link>
              </li>
              <li>
                <Link href="/#security" className="hover:text-white">
                  Security
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-white">
                  Questions and answers
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="mb-4 text-sm font-semibold text-white">
              Your workspace
            </h2>
            <ul className="space-y-3">
              <li>
                <Link href="/sign-in" className="hover:text-white">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/sign-up" className="hover:text-white">
                  Create an account
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white">
                  Dashboard
                </Link>
              </li>
              <li>
                <a
                  href={PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  Cloudence for Android
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="mb-4 text-sm font-semibold text-white">Company</h2>
            <ul className="space-y-3">
              <li>
                <a
                  href="https://www.chefu.co.za?utm_source=cloudence&utm_medium=referral"
                  className="hover:text-white"
                >
                  Chefu Technologies
                </a>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white">
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white">
                  Terms of service
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="mt-12 border-t border-slate-800 pt-7 text-xs leading-6 text-slate-400">
          © {new Date().getFullYear()} CHEFU TECHNOLOGIES (Pty) Ltd. All rights
          reserved.
        </p>
      </div>
    </footer>
  );
}
