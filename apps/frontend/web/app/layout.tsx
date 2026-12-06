import type { Metadata, Viewport } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@owalter/ui/components/Toast";
import type { PracticeDetails } from "@owalter/contracts";
import { PRACTICE } from "@/lib/data/site";
import { getPractice } from "@/lib/content/practice";
import { PracticeProvider } from "@/components/practice/PracticeProvider";
import { scriptSafeJson } from "@/components/marketing/JsonLd";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";
import { BRAND } from "@owalter/contracts";

/* Self-hosted at build time: no request to Google from the browser (which
   matters on the logged-in portal pages), no render-blocking stylesheet, and
   size-adjusted fallbacks so the swap doesn't shift layout. */
const outfit = Outfit({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-outfit",
});
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jakarta",
});

const TITLE = `${BRAND} — ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}`;

/** Read with the practice's details, so the service area in search results is the one the practice saved. */
export async function generateMetadata(): Promise<Metadata> {
  const practice = await getPractice();
  const description = `${PRACTICE.tagline}. Concierge in-home physical therapy led by ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.title}, from ${practice.area.short}, with video visits and remote programs. ${PRACTICE.mission}`;
  return {
    // Relative canonicals and share images resolve against the real domain. Each page sets its own canonical.
    metadataBase: new URL(SITE_URL),
    title: { default: TITLE, template: `%s · ${BRAND}` },
    description,
    applicationName: BRAND,
    authors: [{ name: PRACTICE.practitioner.name }],
    keywords: [
      "concierge physical therapy",
      "in-home physical therapy",
      "physical therapist",
      ...practice.area.cities.slice(0, 6),
      "back pain",
      "sciatica",
      "knee pain",
      "neck pain",
      "chronic pain",
      "movement analysis",
      "Orlando Walters",
    ],
    openGraph: {
      title: TITLE,
      description,
      siteName: BRAND,
      locale: "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description,
    },
    robots: { index: true, follow: true },
    // Search Console ownership (plan §5.8): set GOOGLE_SITE_VERIFICATION to the token
    // from the HTML-tag method, or verify by DNS and leave it unset.
    ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  };
}

export const viewport: Viewport = {
  themeColor: "#e8511f",
  width: "device-width",
  initialScale: 1,
};

/**
 * Local-business structured data, built only from verified practice facts.
 * A service area, never an address: visits are in the patient's home
 * (client feedback 2026-12-03, 1.2). No opening hours either: the practice
 * writes its hours as text, and wrong structured hours would be worse than none.
 */
const jsonLd = (practice: PracticeDetails) => ({
  "@context": "https://schema.org",
  "@type": "MedicalBusiness",
  name: `${BRAND} — Orlando Walters, DPT`,
  url: SITE_URL,
  description: PRACTICE.mission,
  telephone: practice.phone,
  email: practice.email,
  areaServed: practice.area.cities.map((name) => ({ "@type": "City", name })),
  knowsLanguage: practice.languages.toLowerCase().includes("español") ? ["en", "es"] : ["en"],
  founder: {
    "@type": "Person",
    name: PRACTICE.practitioner.name,
    jobTitle: PRACTICE.practitioner.title,
  },
  sameAs: Object.values(PRACTICE.social),
});

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const practice = await getPractice();
  return (
    /* suppressHydrationWarning: the inline script below adds `js` to <html>
       before React hydrates, so the server and client class lists differ by
       design. Scoped to this element only. */
    <html
      lang="en"
      className={`${outfit.variable} ${jakarta.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Marks JS as available before first paint, so the scroll-reveal
            styles only ever hide content that JS can bring back. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.classList.add('js')`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: scriptSafeJson(jsonLd(practice)) }}
        />
      </head>
      <body className="antialiased">
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <PracticeProvider value={practice}>
          <ToastProvider>{children}</ToastProvider>
        </PracticeProvider>
      </body>
    </html>
  );
}
