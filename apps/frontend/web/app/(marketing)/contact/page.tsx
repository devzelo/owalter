import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import { CalendarCheck, Phone } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ContactForm } from "@/components/marketing/ContactForm";
import { PageHero } from "@/components/marketing/PageHero";
import { PRACTICE } from "@/lib/data/site";

export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: "Contact",
  description: `Call, email or message the practice of ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}, in ${PRACTICE.serviceAreas.join(" and ")}. ${PRACTICE.hours[0].days}, ${PRACTICE.hours[0].time}.`,
  openGraph: {
    images: OG_IMAGES,
    title: "Contact · Owalter",
    description: "Book an appointment, or just ask a question.",
    type: "website",
  },
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        label="Contact"
        title="Book an appointment,"
        highlight="or just ask a question"
        body={PRACTICE.contactPromise}
        actions={
          <>
            <Button href="/#book" size="lg" pill>
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
            <Button href={PRACTICE.phoneHref} variant="outline" size="lg" pill>
              <Phone size={17} aria-hidden />
              {PRACTICE.phone}
            </Button>
          </>
        }
      />
      <ContactForm />
    </>
  );
}
