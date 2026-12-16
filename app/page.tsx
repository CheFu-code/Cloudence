import type { Metadata } from "next";
import { Suspense } from "react";
import { FAQS } from "@/lib/landing-content";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { HeroPrimaryAction, HeroSection } from "@/components/landing/HeroSection";
import { InteractiveWorkspaceDemo } from "@/components/landing/InteractiveWorkspaceDemo";
import { FeatureHighlights } from "@/components/landing/FeatureHighlights";
import { StorageBreakdownSection } from "@/components/landing/StorageBreakdownSection";
import { LandingClarity } from "@/components/landing/LandingClarity";
import PricingPlans from "@/components/PricingPlans";
import { SecurityArchitecture } from "@/components/landing/SecurityArchitecture";
import { FAQAccordion } from "@/components/landing/FAQAccordion";
import { CTASection } from "@/components/landing/CTASection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import styles from "@/components/landing/landing.module.css";

import { getCurrentUser } from "@/lib/actions/user.actions";

export const metadata: Metadata = {
  title: { absolute: "Cloudence | Focused Cloud Workspace for Your Files" },
  description:
    "Keep documents, photos, and media together on web and Android. Get started free, organise files into folders, and manage who can access what you share.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Cloudence | Focused Cloud Workspace for Your Files",
    description:
      "Keep documents, photos, and media together on web and Android. Get started free, organise files into folders, and manage who can access what you share.",
    url: "https://cloudence.chefu.co.za",
    siteName: "Cloudence",
    locale: "en_US",
    type: "website",
  },
  keywords: [
    "cloud storage",
    "file workspace",
    "Chefu Technologies",
    "Cloudence",
    "secure file sharing",
    "document management",
    "Android cloud storage",
  ],
};

const softwareApplicationSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Cloudence",
  operatingSystem: "Web",
  applicationCategory: "BusinessApplication",
  url: "https://cloudence.chefu.co.za",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  description:
    "A clean, dependable cloud storage and sharing workspace for documents, images, and media. Engineered by Chefu Technologies.",
};

const faqPageSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
};

async function PersonalizedNavbar({
  user,
}: {
  user: ReturnType<typeof getCurrentUser>;
}) {
  return <LandingNavbar user={await user} />;
}

async function PersonalizedHeroAction({
  user,
}: {
  user: ReturnType<typeof getCurrentUser>;
}) {
  return <HeroPrimaryAction isAuthenticated={Boolean(await user)} />;
}

async function PersonalizedCTA({
  user,
}: {
  user: ReturnType<typeof getCurrentUser>;
}) {
  return <CTASection user={await user} />;
}

async function PersonalizedPlans({
  user,
}: {
  user: ReturnType<typeof getCurrentUser>;
}) {
  return (
    <PricingPlans sectionId="pricing" useDocumentNavigation isAuthenticated={Boolean(await user)} />
  );
}

async function GuestAnalytics({ user }: { user: ReturnType<typeof getCurrentUser> }) {
  return (await user) ? null : <LandingClarity />;
}

export default function HomePage() {
  const currentUser = getCurrentUser();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareApplicationSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqPageSchema),
        }}
      />
      <div className={`${styles.page} min-h-screen font-sans`}>
        <a
          href="#main-content"
          className="sr-only fixed left-4 top-4 z-[60] rounded-lg bg-white px-5 py-3 text-sm font-medium text-teal-900 focus:not-sr-only"
        >
          Skip to content
        </a>
        <Suspense fallback={<LandingNavbar user={null} />}>
          <PersonalizedNavbar user={currentUser} />
        </Suspense>

        <main id="main-content" tabIndex={-1}>
          <HeroSection
            primaryAction={
              <Suspense fallback={<HeroPrimaryAction />}>
                <PersonalizedHeroAction user={currentUser} />
              </Suspense>
            }
          />

          <FeatureHighlights />

          <InteractiveWorkspaceDemo />

          <StorageBreakdownSection />

          <div className={styles.pricingSection}>
            <Suspense fallback={<PricingPlans sectionId="pricing" useDocumentNavigation />}>
              <PersonalizedPlans user={currentUser} />
            </Suspense>
          </div>

          <SecurityArchitecture />

          <FAQAccordion />

          <Suspense fallback={<CTASection />}>
            <PersonalizedCTA user={currentUser} />
          </Suspense>
        </main>

        <LandingFooter
          privacyChoices={
            <Suspense fallback={null}>
              <GuestAnalytics user={currentUser} />
            </Suspense>
          }
        />
      </div>
    </>
  );
}
