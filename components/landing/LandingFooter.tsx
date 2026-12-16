import type { ReactNode } from "react";
import { LandingDocumentLink } from "./LandingDocumentLink";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { PLAY_STORE_URL } from "@/lib/landing-content";
import styles from "./landing.module.css";

export function LandingFooter({ privacyChoices }: { privacyChoices?: ReactNode }) {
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
                <LandingDocumentLink href="/#interactive-demo">Workspace demo</LandingDocumentLink>
              </li>
              <li>
                <LandingDocumentLink href="/#features">Features</LandingDocumentLink>
              </li>
              <li>
                <LandingDocumentLink href="/#storage">Storage and file limits</LandingDocumentLink>
              </li>
              <li>
                <LandingDocumentLink href="/#pricing">Storage plans</LandingDocumentLink>
              </li>
              <li>
                <LandingDocumentLink href="/#security">Security</LandingDocumentLink>
              </li>
              <li>
                <LandingDocumentLink href="/#faq">Questions and answers</LandingDocumentLink>
              </li>
            </ul>
          </div>
          <div>
            <h2>Your workspace</h2>
            <ul>
              <li>
                <LandingDocumentLink href="/sign-in">Sign in</LandingDocumentLink>
              </li>
              <li>
                <LandingDocumentLink href="/sign-up">Create an account</LandingDocumentLink>
              </li>
              <li>
                <LandingDocumentLink href="/dashboard">Dashboard</LandingDocumentLink>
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
                <LandingDocumentLink href="/privacy">Privacy policy</LandingDocumentLink>
              </li>
              <li>
                <LandingDocumentLink href="/terms">Terms of service</LandingDocumentLink>
              </li>
              {privacyChoices}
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
