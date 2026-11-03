import Link from "next/link";
import { Home, ArrowLeft, Search, LifeBuoy, Phone } from "lucide-react";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { Button } from "@owalter/ui/components/Button";
import { Footer } from "@/components/marketing/Footer";
import { Navbar } from "@/components/marketing/Navbar";
import { api } from "@/lib/api";
import { PRACTICE } from "@/lib/data/site";

export default function NotFound() {
  if (api) return <LiveNotFound />;
  return (
    <main
      id="main"
      tabIndex={-1}
      className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-mesh-warm px-6 py-20 text-center"
    >
      <div className="pointer-events-none absolute -top-32 right-0 h-[24rem] w-[24rem] animate-[var(--animate-blob)] rounded-full bg-flame-200/30 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 -left-24 h-[22rem] w-[22rem] animate-[var(--animate-blob)] rounded-full bg-blue-200/25 blur-3xl [animation-delay:-7s]" />

      <div className="relative animate-[var(--animate-fade-up)]">
        <LogoMark className="mx-auto h-20 w-auto" idSuffix="-404" />

        <p className="mt-10 font-display text-[5rem] leading-none font-extrabold tracking-tight text-gradient-brand sm:text-[7rem]">
          404
        </p>

        <h1 className="mt-4 font-display text-2xl font-extrabold text-balance sm:text-3xl">
          This page isn&apos;t part of the demo
        </h1>
        <p className="mx-auto mt-4 max-w-md text-[0.9375rem] leading-relaxed text-ink-500">
          The link may be old, or you may have typed the address by hand. Everything
          in the prototype is reachable from the home page or either portal.
        </p>

        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button href="/" size="lg">
            <Home size={17} />
            Back to Home
          </Button>
          <Button href="/patient" variant="blue" size="lg">
            Patient portal
          </Button>
          <Button href="/therapist" variant="magenta" size="lg">
            Therapist portal
          </Button>
        </div>

        <div className="mx-auto mt-12 grid max-w-lg gap-3 sm:grid-cols-3">
          {[
            { label: "Find a therapist", href: "/patient/find-therapist", icon: Search },
            { label: "Log in", href: "/login", icon: ArrowLeft },
            { label: "Contact support", href: "/contact", icon: LifeBuoy },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="group flex items-center justify-center gap-2 rounded-2xl border border-ink-100 bg-white/70 p-4 text-[0.8125rem] font-semibold text-ink-600 transition-all duration-300 hover:-translate-y-1 hover:border-flame-200 hover:text-flame-600 hover:shadow-[var(--shadow-lift)]"
            >
              <l.icon size={15} />
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}

/** The real site's 404: the normal header and footer, plain words, and the two ways forward. */
function LiveNotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 flex-col items-center justify-center bg-mesh-warm px-6 pt-36 pb-24 text-center lg:pt-44"
      >
        <p className="font-display text-[4rem] leading-none font-extrabold tracking-tight text-flame-550 sm:text-[5rem]">
          404
        </p>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-balance sm:text-3xl">
          We can&apos;t find that page
        </h1>
        <p className="mx-auto mt-4 max-w-md text-[0.9375rem] leading-relaxed text-ink-600">
          The link may be old, or the address may have a typo. You can start again from the home
          page, or call the practice and we&apos;ll help.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button href="/" size="lg">
            <Home size={17} aria-hidden />
            Back to Home
          </Button>
          <Button href={PRACTICE.phoneHref} variant="outline" size="lg">
            <Phone size={17} aria-hidden />
            Call {PRACTICE.phone}
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
