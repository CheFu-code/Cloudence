import { LandingDocumentLink } from "./LandingDocumentLink";
import { ArrowDown, ArrowUpRight, Check } from "lucide-react";
import type { ReactNode } from "react";
import { CloudScene } from "./CloudScene";
import styles from "./landing.module.css";

export function HeroPrimaryAction({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  return (
    <LandingDocumentLink
      href={isAuthenticated ? "/dashboard" : "/sign-up"}
      className={styles.primaryButton}
    >
      {isAuthenticated ? "Open your workspace" : "Find your space"}
      <ArrowUpRight size={18} aria-hidden="true" />
    </LandingDocumentLink>
  );
}

export function HeroSection({ primaryAction }: { primaryAction: ReactNode }) {
  return (
    <section className={styles.hero} aria-labelledby="hero-heading">
      <div className={styles.heroGrid}>
        <div className={styles.heroCopy}>

          <h1 id="hero-heading">
            Less clutter.
            <br />
            More <span className={styles.heroAccent}>headspace.</span>
          </h1>
          <p>
            Your ideas deserve room to grow. Keep your files together, share
            with intention, and take your workspace wherever life happens.
          </p>
          <div className={styles.heroActions}>
            {primaryAction}
            <a href="#interactive-demo" className={styles.textButton}>
              Take a look around <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>

        </div>
        <CloudScene />
      </div>
      <div className={styles.heroBottom}>
        <span>A calmer corner of the internet.</span>
        <a href="#features">
          SCROLL TO EXPLORE <ArrowDown size={13} aria-hidden="true" />
        </a>
        <span>.</span>
      </div>
    </section>
  );
}
