"use client";

import Script from "next/script";
import { useEffect } from "react";

/** A GA4 measurement ID, or unset: no analytics at all. */
const GA_ID = /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_ID ?? "") ? process.env.NEXT_PUBLIC_GA_ID! : null;

/**
 * The public site: the only place analytics may run (plan §5.8, Agreement
 * §5.4). An allowlist, so a route added later stays out until it's listed.
 */
const PUBLIC = [
  "/about",
  "/blog",
  "/contact",
  "/exercises",
  "/for-patients",
  "/for-therapists",
  "/notice-of-privacy-practices",
  "/physical-therapy",
  "/podcasts",
  "/privacy",
  "/programs",
  "/resources",
  "/reviews",
  "/services",
  "/terms",
  "/videos",
];

export const isPublicPath = (path: string) => path === "/" || PUBLIC.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Google Analytics 4 on public pages only. The marketing layout renders it,
 * so sign-in, sign-up and the portals never load it. After an in-app move to
 * one of those it stays in memory, so Google's opt-out flag, read before every
 * hit, follows the address bar: nothing is sent from a page that isn't public,
 * whichever fires first, the move or the hit. Off unless NEXT_PUBLIC_GA_ID is
 * set; Google signals and ad personalisation are off.
 */
export function Analytics() {
  useEffect(() => {
    if (!GA_ID) return;
    Object.defineProperty(window, `ga-disable-${GA_ID}`, {
      configurable: true,
      get: () => !isPublicPath(window.location.pathname),
    });
  }, []);

  if (!GA_ID) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="lazyOnload" />
      <Script id="ga4" strategy="lazyOnload">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}',{allow_google_signals:false,allow_ad_personalization_signals:false});`}
      </Script>
    </>
  );
}
