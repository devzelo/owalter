import Link from "next/link";
import { ArrowLeft, Home, LifeBuoy, Phone, Search } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { Footer } from "@/components/marketing/Footer";
import { Navbar } from "@/components/marketing/Navbar";
import { StatusScreen } from "@/components/marketing/StatusScreen";
import { api } from "@/lib/api";
import { telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

export default function NotFound() {
  if (api) return <LiveNotFound />;

  return (
    <div className="flex min-h-dvh flex-col">
      <StatusScreen
        logo
        code="404"
        title="This page isn't part of the demo"
        body="The link may be old, or you may have typed the address by hand. Everything in the prototype is reachable from the home page or either portal."
        actions={
          <>
            <Button href="/" size="lg" pill>
              <Home size={17} aria-hidden />
              Back to Home
            </Button>
            <Button href="/patient" variant="outline" size="lg" pill>
              Patient portal
            </Button>
            <Button href="/therapist" variant="magenta" size="lg" pill>
              Therapist portal
            </Button>
          </>
        }
      >
        <ul className="mx-auto mt-12 grid max-w-lg gap-3 sm:grid-cols-3">
          {[
            { label: "Find a therapist", href: "/patient/find-therapist", icon: Search },
            { label: "Log in", href: "/login", icon: ArrowLeft },
            { label: "Contact support", href: "/contact", icon: LifeBuoy },
          ].map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/15 px-4 text-[0.8125rem] font-semibold text-white transition-colors hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-blue-300 focus-visible:outline-none"
              >
                <l.icon size={15} aria-hidden />
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </StatusScreen>
    </div>
  );
}

/** The real site's 404: the normal header and footer, plain words, and the two ways forward. */
async function LiveNotFound() {
  const practice = await getPractice();
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <StatusScreen
        code="404"
        title="We can't find that page"
        className="pt-36 lg:pt-44"
        body="The link may be old, or the address may have a typo. You can start again from the home page, or call the practice and we'll help."
        actions={
          <>
            <Button href="/" size="lg" pill>
              <Home size={17} aria-hidden />
              Back to Home
            </Button>
            <Button href={telHref(practice.phone)} variant="outline" size="lg" pill>
              <Phone size={17} aria-hidden />
              Call {practice.phone}
            </Button>
          </>
        }
      />
      <Footer />
    </div>
  );
}
