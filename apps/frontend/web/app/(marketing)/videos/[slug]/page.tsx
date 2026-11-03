import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Play,
  PlayCircle,
  Youtube,
  ExternalLink,
  CalendarCheck,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { Breadcrumbs } from "@owalter/ui/components/Bits";
import { PractitionerImage } from "@/components/brand/PractitionerPhoto";
import {
  VIDEO_CATEGORIES,
  getVideoCategory,
  YOUTUBE_CHANNEL,
} from "@/lib/data/media";
import { PRACTICE } from "@/lib/data/site";
import { cn } from "@owalter/ui/lib/utils";

const GRADIENT: Record<string, string> = {
  flame: "from-flame-500 to-flame-600",
  blue: "from-blue-500 to-blue-700",
  magenta: "from-magenta-500 to-magenta-600",
  mint: "from-mint-500 to-mint-600",
  violet: "from-violet-500 to-violet-600",
  amber: "from-amber-500 to-amber-600",
};

export function generateStaticParams() {
  return VIDEO_CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = getVideoCategory(slug);
  if (!cat) return { title: "Series not found" };
  return {
    title: `${cat.name} — Videos`,
    description: cat.blurb,
    openGraph: { title: cat.name, description: cat.blurb, type: "video.other" },
  };
}

export default async function VideoCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cat = getVideoCategory(slug);
  if (!cat) notFound();

  const others = VIDEO_CATEGORIES.filter((c) => c.slug !== slug).slice(0, 3);

  return (
    <>
      <section className="py-14 sm:py-16">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Videos", href: "/videos" },
              { label: cat.name },
            ]}
          />

          {/* Player surface */}
          <div className="relative mt-6 flex aspect-video items-center justify-center overflow-hidden rounded-3xl shadow-[var(--shadow-lift)]">
            <PractitionerImage
              rounded="rounded-none"
              overlay={false}
              priority
              className="absolute inset-0 h-full w-full"
            />
            <span
              className={cn(
                "pointer-events-none absolute inset-0 bg-gradient-to-tr opacity-70 mix-blend-multiply",
                GRADIENT[cat.accent],
              )}
            />
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-900/75 via-transparent to-transparent" />
            <a
              href={YOUTUBE_CHANNEL}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative flex flex-col items-center"
              aria-label={`Watch ${cat.name} on YouTube`}
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/95 text-ink-900 shadow-2xl transition-transform duration-300 group-hover:scale-110">
                <Play size={30} className="ml-1.5 fill-current" />
              </span>
              <span className="mt-5 text-sm font-bold text-white">
                Watch on YouTube
              </span>
            </a>
          </div>

          <div className="mt-8 flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0 max-w-2xl">
              <h1 className="font-display text-[2rem] leading-tight font-extrabold text-balance sm:text-[2.5rem]">
                {cat.name}
              </h1>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
                {cat.blurb}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-ink-400">
                Presented by {PRACTICE.practitioner.name},{" "}
                {PRACTICE.practitioner.credential}. Individual episodes in this
                series are published on the Owalter YouTube channel — open it to
                watch the full playlist.
              </p>
            </div>
            <Button href={YOUTUBE_CHANNEL} size="lg">
              <Youtube size={18} />
              Open playlist
              <ExternalLink size={14} />
            </Button>
          </div>

          {/* Safety note — this is exercise content */}
          <div className="mt-10 rounded-3xl border border-amber-100 bg-amber-50 p-6">
            <h2 className="text-[0.9375rem] font-bold text-amber-900">
              Before you follow along
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-amber-800">
              These videos are general education, not a personal treatment plan.
              If a movement causes sharp pain, stop. For pain that is not
              settling, book an assessment so the cause can be established first.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button href="/contact" size="md">
                <CalendarCheck size={16} />
                Book an Appointment
              </Button>
              <Button href="/physical-therapy" variant="outline" size="md">
                What we treat
              </Button>
            </div>
          </div>

          <div className="mt-10">
            <Button href="/videos" variant="ghost" size="md">
              <ArrowLeft size={16} />
              Back to all series
            </Button>
          </div>
        </div>
      </section>

      {/* More series */}
      <section className="border-t border-ink-100 bg-cream-100 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-[1.75rem] font-extrabold">
              More series
            </h2>
            <Button href="/videos" variant="outline" size="md">
              All videos
              <ArrowRight size={16} />
            </Button>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {others.map((o) => (
              <Link
                key={o.slug}
                href={`/videos/${o.slug}`}
                className="group flex flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]"
              >
                <div
                  className={cn(
                    "relative flex h-28 items-center justify-center bg-gradient-to-br",
                    GRADIENT[o.accent],
                  )}
                >
                  <div className="absolute inset-0 bg-grid-faint opacity-15" />
                  <PlayCircle
                    size={34}
                    strokeWidth={1.3}
                    className="relative text-white/60"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-[0.9375rem] font-bold group-hover:text-flame-600">
                    {o.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 flex-1 text-[0.8125rem] leading-relaxed text-ink-500">
                    {o.blurb}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
