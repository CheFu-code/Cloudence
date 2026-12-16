import { LandingDocumentLink } from "./LandingDocumentLink";
import { ArrowDown, ArrowUpRight, Check } from "lucide-react";
import { getCurrentUser } from "@/lib/actions/user.actions";
import type { LandingUser } from "@/types/landing";
import { CloudScene } from "./CloudScene";
import styles from "./landing.module.css";

export async function HeroSection({
  user: providedUser,
}: { user?: LandingUser | null } = {}) {
  const user =
    providedUser !== undefined ? providedUser : await getCurrentUser();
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
            <LandingDocumentLink
              href={user ? "/dashboard" : "/sign-up"}
              className={styles.primaryButton}
            >
              {user ? "Open your workspace" : "Find your space"}
              <ArrowUpRight size={18} aria-hidden="true" />
            </LandingDocumentLink>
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
