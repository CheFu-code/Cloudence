import { LandingDocumentLink } from "./LandingDocumentLink";
import { ArrowUpRight, Cloud } from "lucide-react";
import type { LandingUser } from "@/types/landing";
import styles from "./landing.module.css";

export function CTASection({ user = null }: { user?: LandingUser | null }) {
  return (
    <section className={styles.cta} aria-labelledby="cta-heading">
      <div className={styles.ctaOrb} aria-hidden="true">
        <Cloud size={110} strokeWidth={0.8} />
      </div>
      <span className={styles.eyebrow}>
        A FRESH START, WITH A LITTLE MORE SPACE.
      </span>
      <h2 id="cta-heading">
        Great things start
        <br />
        with <span>a little room.</span>
      </h2>
      <p>
        Your next idea. Your favourite memories. Your everyday work.
        <br />
        There&apos;s a place for all of it.
      </p>
      <LandingDocumentLink
        href={user ? "/dashboard" : "/sign-up"}
        className={styles.primaryButton}
      >
        {user ? "Open your workspace" : "Make yourself at home"}
        <ArrowUpRight size={18} aria-hidden="true" />
      </LandingDocumentLink>
     
    </section>
  );
}
