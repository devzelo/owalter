import { publicEpisodeResponseSchema, publicEpisodesResponseSchema, publicVideosResponseSchema, type EpisodeSummary } from "@owalter/contracts";
import { EPISODES_SNAPSHOT, VIDEO_CATEGORIES_SNAPSHOT, type Episode, type EpisodeWithNotes, type VideoCategory } from "@/lib/data/media";
import { NotFound, fromApi, longDate, readPublic } from "./api";

/*
 * The podcast and the video series as the practice keeps them in the admin
 * portal (plan §7.1), read on the server: ./api says where they come from.
 * Only the shown ones: episodes newest first, series in the practice's order.
 */

const toEpisode = (e: EpisodeSummary): Episode => ({ ...e, date: longDate(e.isoDate) });
const withoutNotes = ({ notes: _notes, ...e }: EpisodeWithNotes): Episode => e;

/** Every shown episode, newest first. */
export const getEpisodes = (): Promise<Episode[]> =>
  fromApi(
    async () => publicEpisodesResponseSchema.parse(await readPublic("/podcast", ["podcast"])).episodes.map(toEpisode),
    () => EPISODES_SNAPSHOT.map(withoutNotes),
  );

/** One shown episode with its show notes, or null if there's none at that address. */
export async function getEpisode(slug: string): Promise<EpisodeWithNotes | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  try {
    return await fromApi(
      async () => {
        const { episode } = publicEpisodeResponseSchema.parse(await readPublic(`/podcast/${slug}`, ["podcast", `episode:${slug}`]));
        return { ...toEpisode(episode), notes: episode.notes };
      },
      () => EPISODES_SNAPSHOT.find((e) => e.slug === slug) ?? null,
    );
  } catch (err) {
    if (err instanceof NotFound) return null;
    throw err;
  }
}

/** Others to listen to next: the newest. */
export const relatedEpisodes = async (slug: string, limit = 3) => (await getEpisodes()).filter((e) => e.slug !== slug).slice(0, limit);

/** Every shown video series, in order, with its videos. */
export const getVideoCategories = (): Promise<VideoCategory[]> =>
  fromApi(async () => publicVideosResponseSchema.parse(await readPublic("/videos", ["videos"])).categories, () => VIDEO_CATEGORIES_SNAPSHOT);
