import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset your password",
  // Account pages have nothing for search engines.
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
