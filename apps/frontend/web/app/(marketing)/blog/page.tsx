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
import { getPageText } from "@/lib/content/pages";
import { BRAND } from "@owalter/contracts";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getPageText("blog");
  return {
    alternates: { canonical: "/blog" },
    title: text["seo.title"],
    description: text["seo.description"],
    openGraph: {
      images: OG_IMAGES,
      title: `${text["seo.title"]} · ${BRAND}`,
      description: `Articles on pain, movement and recovery by ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}.`,
      type: "website",
    },
  };
}

export default async function BlogPage() {
  const posts = await getPosts();
  const text = await getPageText("blog", { articles: posts.length });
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
