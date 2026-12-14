import {
  ArrowUpRight,
  FolderOpen,
  History,
  LockKeyhole,
  Smartphone,
  Check,
  FileText,
  ImageIcon,
  Film,
} from "lucide-react";
import { PLAY_STORE_URL } from "@/lib/landing-content";
import styles from "./landing.module.css";
import { Effect } from "@animate-ui/react/primitives/effects/effect";

export function FeatureHighlights() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className={styles.section}
    >
      <div className={styles.sectionHeading}>
        <div>
          <h2 id="features-heading">
            Everything in its place.
            <br />
            <span>Including you.</span>
          </h2>
        </div>
        <p>
          From your next big project to the little things you want to keep. Make
          room for it all.
        </p>
      </div>
      <Effect asChild inView fade slide={{ offset: 16 }}>
        <div className={styles.featureGrid}>
          <article className={`${styles.featureCard} ${styles.organiseCard}`}>
            <div className={styles.featureTop}>
              <FolderOpen size={21} />
              <span>01 — ORGANISE</span>
            </div>
            <div className={styles.stackVisual} aria-hidden="true">
              <div>
                <FileText size={20} />
                <span>Ideas worth keeping</span>
                <span>12 files</span>
              </div>
              <div>
                <ImageIcon size={20} />
                <span>A little inspiration</span>
                <span>24 files</span>
              </div>
              <div>
                <Film size={20} />
                <span>Work in progress</span>
                <span>8 files</span>
              </div>
            </div>
            <h3>
              Less searching.
              <br />
              More finding.
            </h3>
            <p>
              Give every project a folder. Browse by file type, or search by
              name and get back to what matters.
            </p>
            <span className={styles.featureDetail}>
              Your own kind of organised <ArrowUpRight size={17} />
            </span>
          </article>
          <article className={`${styles.featureCard} ${styles.shareCard}`}>
            <div className={styles.featureTop}>
              <LockKeyhole size={21} />
              <span>02 — SHARE</span>
            </div>
            <div className={styles.sharingVisual} aria-hidden="true">
              <div className={styles.avatarRow}>
                <span>J</span>
                <span>K</span>
                <span>+1</span>
              </div>
              <div>
                <Check size={15} /> The right people. The right access.
              </div>
              <span className={styles.accessPill}>
                <LockKeyhole size={12} /> You&apos;re in control
              </span>
            </div>
            <h3>
              Good work is
              <br />
              better shared.
            </h3>
            <p>
              Invite people by email, set an access expiry, and remove access
              whenever you need to.
            </p>
            <span className={styles.featureDetail}>
              Open doors, on your terms <ArrowUpRight size={17} />
            </span>
          </article>
          <article className={`${styles.featureCard} ${styles.recoveryCard}`}>
            <div className={styles.featureTop}>
              <History size={21} />
              <span>03 — REVISIT</span>
            </div>
            <h3>
              A little room for
              <br />
              “on second thought.”
            </h3>
            <p>
              Recover deleted files for 7 days with Pro or 30 days with Pro
              Plus. Revisit your last 5 versions with Pro Plus.
            </p>
            <a href="#pricing" className={styles.featureDetail}>
              Find your plan <ArrowUpRight size={17} />
            </a>
            <span className={styles.recoveryDecor} aria-hidden="true">
              <History />
            </span>
          </article>
          <article className={`${styles.featureCard} ${styles.mobileCard}`}>
            <div className={styles.featureTop}>
              <Smartphone size={21} />
              <span>04 — GO ANYWHERE</span>
            </div>
            <h3>
              Same space.
              <br />
              Change of scenery.
            </h3>
            <p>
              From your browser to your Android phone. One account keeps your
              files and storage plan within reach.
            </p>
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.featureDetail}
            >
              Meet Cloudence for Android <ArrowUpRight size={17} />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <div className={styles.phoneDecor} aria-hidden="true">
              <span />
              <FolderOpen size={32} />
              <i />
              <i />
              <i />
            </div>
          </article>
        </div>
      </Effect>
    </section>
  );
}
