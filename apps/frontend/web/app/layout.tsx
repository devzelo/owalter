import type { Metadata, Viewport } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@owalter/ui/components/Toast";
import { PRACTICE } from "@/lib/data/site";
import { scriptSafeJson } from "@/components/marketing/JsonLd";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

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

const TITLE = `Owalter — ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}`;
const DESCRIPTION = `${PRACTICE.tagline}. One-to-one physical therapy led by ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.title}, serving ${PRACTICE.serviceAreas.join(" and ")}. ${PRACTICE.mission}`;

export const metadata: Metadata = {
  // Relative canonicals and share images resolve against the real domain. Each page sets its own canonical.
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s · Owalter" },
  description: DESCRIPTION,
  applicationName: "Owalter",
  authors: [{ name: PRACTICE.practitioner.name }],
  keywords: [
    "physical therapy",
    "physical therapist",
    "Pembroke Pines",
    "Fort Lauderdale",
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
    description: DESCRIPTION,
    siteName: "Owalter",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: { index: true, follow: true },
  // Search Console ownership (plan §5.8): set GOOGLE_SITE_VERIFICATION to the token
  // from the HTML-tag method, or verify by DNS and leave it unset.
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#e8511f",
  width: "device-width",
  initialScale: 1,
};

/** Local-business structured data, built only from verified practice facts. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "MedicalBusiness",
  name: "Owalter — Orlando Walters, DPT",
  url: SITE_URL,
  description: PRACTICE.mission,
  telephone: PRACTICE.phone,
  email: PRACTICE.email,
  areaServed: PRACTICE.serviceAreas,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Pembroke Pines",
    addressRegion: "FL",
    addressCountry: "US",
  },
  founder: {
    "@type": "Person",
    name: PRACTICE.practitioner.name,
    jobTitle: PRACTICE.practitioner.title,
  },
  sameAs: Object.values(PRACTICE.social),
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "08:00",
      closes: "19:00",
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
          dangerouslySetInnerHTML={{ __html: scriptSafeJson(JSON_LD) }}
        />
      </head>
      <body className="antialiased">
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
