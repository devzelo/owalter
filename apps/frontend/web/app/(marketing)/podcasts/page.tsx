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

export async function generateMetadata(): Promise<Metadata> {
  const episodes = await getEpisodes();
  return {
    alternates: { canonical: "/podcasts" },
    title: "Podcasts",
    description: `${PODCAST.name} — ${episodes.length} episodes hosted by ${PODCAST.host}. Conversations with athletes, clinicians and everyday people about movement, injury and recovery.`,
    openGraph: {
      images: OG_IMAGES,
      title: `${PODCAST.name} · Owalter`,
      description: PODCAST.description,
      type: "website",
    },
  };
}

export default async function PodcastsPage() {
  const episodes = await getEpisodes();
  return (
    <>
      <PageHero
        label="Podcast"
        title="The OW Podcast,"
        highlight="every episode"
        body={PODCAST.description}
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
