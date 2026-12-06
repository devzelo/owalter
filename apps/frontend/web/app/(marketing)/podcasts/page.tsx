import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import { ExternalLink, ArrowRight } from "lucide-react";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { PageHero } from "@/components/marketing/PageHero";
import { Section } from "@/components/marketing/Section";
import { PodcastList } from "@/components/resources/PodcastList";
import { Button } from "@owalter/ui/components/Button";
import { getEpisodes } from "@/lib/content/media";
import { PODCAST } from "@/lib/data/media";
import { getPageText } from "@/lib/content/pages";
import { BRAND } from "@owalter/contracts";

export async function generateMetadata(): Promise<Metadata> {
  const episodes = await getEpisodes();
  const text = await getPageText("podcasts", { episodes: episodes.length });
  return {
    alternates: { canonical: "/podcasts" },
    title: text["seo.title"],
    description: text["seo.description"],
    openGraph: {
      images: OG_IMAGES,
      title: `${PODCAST.name} · ${BRAND}`,
      description: PODCAST.description,
      type: "website",
    },
  };
}

export default async function PodcastsPage() {
  const text = await getPageText("podcasts");
  const episodes = await getEpisodes();
  return (
    <>
      <PageHero
        label={text["hero.label"]}
        title={text["hero.title"]}
        highlight={text["hero.highlight"]}
        body={text["hero.body"]}
        actions={
          <>
            <Button href={PODCAST.homeUrl} size="lg" pill>
              Listen on rss.com
              <ExternalLink size={16} aria-hidden />
            </Button>
            <Button href="/resources" variant="outline" size="lg" pill>
              All resources
              <ArrowRight size={17} aria-hidden />
            </Button>
          </>
        }
      />

      <Section tone="cream">
        <div className="mx-auto max-w-5xl">
          <PodcastList episodes={episodes} />
        </div>
      </Section>

      <ClosingCta light="Working through" strong="an injury?" />
    </>
  );
}
