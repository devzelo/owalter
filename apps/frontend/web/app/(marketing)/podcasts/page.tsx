import type { Metadata } from "next";
import { ExternalLink, ArrowRight } from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { PodcastList } from "@/components/resources/PodcastList";
import { Button } from "@owalter/ui/components/Button";
import { PODCAST, EPISODES } from "@/lib/data/media";

export const metadata: Metadata = {
  title: "Podcasts",
  description: `${PODCAST.name} — ${EPISODES.length} episodes hosted by ${PODCAST.host}. Conversations with athletes, clinicians and everyday people about movement, injury and recovery.`,
  openGraph: {
    title: `${PODCAST.name} · Owalter`,
    description: PODCAST.description,
    type: "website",
  },
};

export default function PodcastsPage() {
  return (
    <>
      <PageHero
        label="Podcast"
        title="The OW Podcast,"
        highlight="every episode"
        body={PODCAST.description}
        actions={
          <>
            <Button href={PODCAST.homeUrl} size="lg">
              Listen on rss.com
              <ExternalLink size={16} />
            </Button>
            <Button href="/resources" variant="outline" size="lg">
              All resources
              <ArrowRight size={17} />
            </Button>
          </>
        }
      />

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <PodcastList />
        </div>
      </section>
    </>
  );
}
