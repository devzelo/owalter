import { Navbar } from "@/components/marketing/Navbar";
import { Footer } from "@/components/marketing/Footer";
import { MobileActionBar } from "@/components/marketing/MobileActionBar";
import { Analytics } from "@/components/marketing/Analytics";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Bottom padding on phones matches the sticky Call / Book bar.
    <div className="flex min-h-dvh flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <Navbar />
      {/* Offset must match the fixed header: 72px nav row, plus the 36px
          utility strip that appears from lg up (72 + 36 = 108px). */}
      <main id="main" tabIndex={-1} className="flex-1 pt-18 lg:pt-27">{children}</main>
      <Footer />
      <MobileActionBar />
      {/* Public pages only: this layout is the only place it's rendered. */}
      <Analytics />
    </div>
  );
}
