import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/PageHero";
import { BlogList } from "@/components/resources/BlogList";
import { Button } from "@owalter/ui/components/Button";
import { CalendarCheck, ArrowRight } from "lucide-react";
import { PRACTICE } from "@/lib/data/site";
import { POSTS } from "@/lib/data/blog";

export const metadata: Metadata = {
  title: "Blog",
  description: `Articles on pain, movement and recovery by ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — covering back pain and sciatica, knee and neck pain, core strength and concierge physical therapy.`,
  openGraph: {
    title: "Blog · Owalter",
    description: `Articles on pain, movement and recovery by ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}.`,
    type: "website",
  },
};

export default function BlogPage() {
  return (
    <>
      <PageHero
        label="Blog"
        title="Understand your pain,"
        highlight="then do something about it"
        body={`${POSTS.length} articles written by ${PRACTICE.practitioner.name} — on what actually causes pain, what to do about it, and how to keep the progress you make.`}
        actions={
          <>
            <Button href="/contact" size="lg">
              <CalendarCheck size={18} />
              Book an Appointment
            </Button>
            <Button href="/resources" variant="outline" size="lg">
              All resources
              <ArrowRight size={17} />
            </Button>
          </>
        }
      />

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <BlogList />
        </div>
      </section>
    </>
  );
}
