import { Navbar } from "@/components/marketing/Navbar";
import { Footer } from "@/components/marketing/Footer";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      {/* Offset must match the fixed header: 72px nav row, plus the 36px
          utility strip that appears from lg up (72 + 36 = 108px). */}
      <main id="main" tabIndex={-1} className="flex-1 pt-18 lg:pt-27">{children}</main>
      <Footer />
    </div>
  );
}
