import type { Metadata, Viewport } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@owalter/ui/components/Toast";
import "./globals.css";

/* Same self-hosted brand fonts as the web app; the CSS variables feed the
   --font-display / --font-sans tokens in @owalter/ui/styles.css. */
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

export const metadata: Metadata = {
  title: { default: "Owalter Admin", template: "%s · Owalter Admin" },
  description: "Content and account management for the Owalter platform.",
  applicationName: "Owalter Admin",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#e8511f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html data-accent="magenta" lang="en" className={`${outfit.variable} ${jakarta.variable}`}>
      <body className="antialiased">
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
