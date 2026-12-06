import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import { CalendarCheck, Phone } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ContactForm } from "@/components/marketing/ContactForm";
import { PageHero } from "@/components/marketing/PageHero";
import { getPageText } from "@/lib/content/pages";
import { BRAND, telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getPageText("contact");
  return {
    alternates: { canonical: "/contact" },
    title: text["seo.title"],
    description: text["seo.description"],
    openGraph: {
      images: OG_IMAGES,
      title: `${text["seo.title"]} · ${BRAND}`,
      description: "Book an appointment, or just ask a question.",
      type: "website",
    },
  };
}

export default async function ContactPage() {
  const practice = await getPractice();
  const text = await getPageText("contact");
  return (
    <>
      <PageHero
        label={text["hero.label"]}
        title={text["hero.title"]}
        highlight={text["hero.highlight"]}
        body={text["hero.body"]}
        actions={
          <>
            <Button href="/#book" size="lg" pill>
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
            <Button href={telHref(practice.phone)} variant="outline" size="lg" pill>
              <Phone size={17} aria-hidden />
              {practice.phone}
            </Button>
          </>
        }
      />
      <ContactForm />
    </>
  );
}
