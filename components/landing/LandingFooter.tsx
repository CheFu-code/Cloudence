import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { PLAY_STORE_URL } from "@/lib/landing-content";
import styles from "./landing.module.css";

export function LandingFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerGrid}>
          <div className={styles.footerBrand}>
            <BrandLogo />
            <p>
              A little less scattered.
              <br />A little more space to be you.
            </p>
          </div>
          <div>
            <h2>Explore</h2>
            <ul>
              <li>
                <Link href="/#interactive-demo">Workspace demo</Link>
              </li>
              <li>
                <Link href="/#features">Features</Link>
              </li>
              <li>
                <Link href="/#storage">Storage and file limits</Link>
              </li>
              <li>
                <Link href="/#pricing">Storage plans</Link>
              </li>
              <li>
                <Link href="/#security">Security</Link>
              </li>
              <li>
                <Link href="/#faq">Questions and answers</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>Your workspace</h2>
            <ul>
              <li>
                <Link href="/sign-in">Sign in</Link>
              </li>
              <li>
                <Link href="/sign-up">Create an account</Link>
              </li>
              <li>
                <Link href="/dashboard">Dashboard</Link>
              </li>
              <li>
                <a
                  href={PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Cloudence for Android{" "}
                  <ArrowUpRight
                    size={11}
                    className="inline"
                    aria-hidden="true"
                  />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2>Made with care</h2>
            <ul>
              <li>
                <a href="https://www.chefu.co.za?utm_source=cloudence&utm_medium=referral">
                  Chefu Technologies
                </a>
              </li>
              <li>
                <Link href="/privacy">Privacy policy</Link>
              </li>
              <li>
                <Link href="/terms">Terms of service</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className={styles.footerWordmark} aria-hidden="true">
          Cloudence.
        </div>
        <div className={styles.footerBottom}>
          <p>© {new Date().getFullYear()} Cloudence. All rights reserved.</p>
          <span>A calmer corner of the internet. Made in South Africa.</span>
        </div>
      </div>
    </footer>
  );
}
