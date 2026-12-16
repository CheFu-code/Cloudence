import { LandingDocumentLink } from "./LandingDocumentLink";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import styles from "./landing.module.css";

const protections = [
  {
    title: "Your account controls access",
    description:
      "Sign in through your account. Cloudence checks permissions on the server before allowing access to private files and shared content.",
  },
  {
    title: "Checks before a file is stored",
    description:
      "Uploads are scanned for malware and checked for disguised executable files and exposed credentials, such as private keys. SVG uploads are sanitised to remove unsafe content.",
  },
  {
    title: "Less hidden information in photos",
    description:
      "Supported photo uploads are processed to remove embedded metadata, including EXIF location tags. Details visible within the image itself remain part of the photo.",
  },
  {
    title: "Sharing you can change",
    description:
      "Review recipients, set access expiry dates, and revoke sharing when you need to. Pro Plus adds password-protected links with expiry dates and download limits.",
  },
];
export function SecurityArchitecture() {
  return (
    <section
      id="security"
      aria-labelledby="security-heading"
      className={styles.security}
    >
      <div className={styles.securityInner}>
        <div className={styles.securityIntro}>
          <h2 id="security-heading">
            Your space.
            <br />
            Your boundaries.
          </h2>
          <p>
            Some things are meant to stay yours. Practical upload checks and
            sharing controls help you look after what matters.
          </p>
          <LandingDocumentLink href="/privacy">
            Read our privacy policy{" "}
            <ArrowUpRight size={16} aria-hidden="true" />
          </LandingDocumentLink>
          <div className={styles.shieldVisual} aria-hidden="true">
            <ShieldCheck />
          </div>
        </div>
        <div>
          {protections.map((protection) => (
            <article key={protection.title}>
              <h3>{protection.title}</h3>
              <p>{protection.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
