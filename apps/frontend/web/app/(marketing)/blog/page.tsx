import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { PageHero } from "@/components/marketing/PageHero";
import { Section } from "@/components/marketing/Section";
import { BlogList } from "@/components/resources/BlogList";
import { Button } from "@owalter/ui/components/Button";
import { CalendarCheck, ArrowRight } from "lucide-react";
import { PRACTICE } from "@/lib/data/site";
import { getPosts } from "@/lib/content/posts";

export const metadata: Metadata = {
  alternates: { canonical: "/blog" },
  title: "Blog",
  description: `Articles on pain, movement and recovery by ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — covering back pain and sciatica, knee and neck pain, core strength and concierge physical therapy.`,
  openGraph: {
    images: OG_IMAGES,
    title: "Blog · Owalter",
    description: `Articles on pain, movement and recovery by ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}.`,
    type: "website",
  },
};

export default async function BlogPage() {
  const posts = await getPosts();
  return (
    <>
      <PageHero
        label="Blog"
        title="Understand your pain,"
        highlight="then do something about it"
        body={`${posts.length} articles written by ${PRACTICE.practitioner.name} — on what actually causes pain, what to do about it, and how to keep the progress you make.`}
        actions={
          <>
            <Button href="/#book" size="lg" pill>
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
            <Button href="/resources" variant="outline" size="lg" pill>
              All resources
              <ArrowRight size={17} aria-hidden />
            </Button>
          </>
        }
      />

      <Section tone="cream">
        <BlogList posts={posts} />
      </Section>

      <ClosingCta light="Pain that isn't" strong="settling on its own?" />
    </>
  );
}
