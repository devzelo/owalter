/* ------------------------------------------------------------------
   Podcast + video content from orlandowalters.com

   PODCASTS — "The OW Podcast". Episode numbers, titles, dates and the
   rss.com episode links are taken from the original site. The site does
   not publish per-episode descriptions or durations, so those fields are
   absent rather than invented.

   VIDEOS — the original /videos page exposes category headings only; the
   individual titles, durations and embed IDs are not in its markup. We
   therefore model the real categories and link out to the YouTube
   channel, rather than inventing a video library.
   ------------------------------------------------------------------ */

import { PRACTICE } from "./site";

/* ------------------------------- Podcast ------------------------------- */

export type Episode = {
  slug: string;
  season: number;
  episode: number;
  title: string;
  date: string;
  isoDate: string;
  /** Canonical episode page on rss.com. */
  listenUrl: string;
};

export const PODCAST = {
  name: "The OW Podcast",
  host: PRACTICE.practitioner.name,
  /**
   * Neutral description written from the actual episode list. The show
   * blurb on the original site describes a different subject matter to
   * the episodes it publishes, so it is not reproduced here.
   */
  description:
    "Conversations with athletes, clinicians and everyday people about movement, injury, recovery and staying in the game — hosted by Dr. Orlando Walters, DPT.",
  homeUrl: "https://rss.com/podcasts/theowpodcast/",
} as const;

const rss = (id: string) => `https://rss.com/podcasts/theowpodcast/${id}/`;

export const EPISODES: Episode[] = [
  { slug: "s2e5-desk-job-bad-back", season: 2, episode: 5, title: "Desk Job, Bad Back? 3 Things You Can Do Today", date: "July 28, 2025", isoDate: "2025-07-28", listenUrl: rss("2087871") },
  { slug: "s2e4-balance-over-60", season: 2, episode: 4, title: "Balance Over 60: The One Muscle Group You're Ignoring", date: "July 21, 2025", isoDate: "2025-07-21", listenUrl: rss("2087865") },
  { slug: "s2e3-stretching-before-a-workout", season: 2, episode: 3, title: "Stretching Before a Workout? The Truth You Didn't Expect", date: "July 14, 2025", isoDate: "2025-07-14", listenUrl: rss("2087861") },
  { slug: "s2e2-knee-pain-isnt-age", season: 2, episode: 2, title: "Your Knee Pain Isn't Age, It's Movement", date: "July 7, 2025", isoDate: "2025-07-07", listenUrl: rss("2087854") },
  { slug: "s2e1-hamstrings-always-tight", season: 2, episode: 1, title: "Why Your Hamstrings Always Feel Tight (Even When You Stretch)", date: "June 30, 2025", isoDate: "2025-06-30", listenUrl: rss("2087851") },
  { slug: "s1e11-vegan-athletes-road-to-recovery", season: 1, episode: 11, title: "Triumph Over Trials: A Vegan Athlete's Road to Recovery", date: "November 4, 2024", isoDate: "2024-11-04", listenUrl: rss("1734194") },
  { slug: "s1e10-stretching-borders", season: 1, episode: 10, title: "Stretching Borders: South African Athletics, Ocean Depths, and Cross-Cultural Insights", date: "October 29, 2024", isoDate: "2024-10-29", listenUrl: rss("1725182") },
  { slug: "s1e9-flames-to-gains", season: 1, episode: 9, title: "Flames to Gains: A Firefighter's Path to Strength", date: "October 20, 2024", isoDate: "2024-10-20", listenUrl: rss("1700411") },
  { slug: "s1e8-movement-mastery", season: 1, episode: 8, title: "Movement Mastery: A PT Student's Perspective on CrossFit, Powerlifting, and Injury Prevention", date: "October 13, 2024", isoDate: "2024-10-13", listenUrl: rss("1681293") },
  { slug: "s1e7-child-dreamer-to-pro-boxer", season: 1, episode: 7, title: "From a Child Dreamer to a Pro Boxer: Abel Gonzalez's Journey in the Super Middleweight Division", date: "October 7, 2024", isoDate: "2024-10-07", listenUrl: rss("1681175") },
  { slug: "s1e6-bbl-rehabilitation", season: 1, episode: 6, title: "Booty Bliss: The Ultimate Guide to BBL Rehabilitation with Kevaughn Anderson", date: "April 28, 2024", isoDate: "2024-04-28", listenUrl: rss("1455260") },
  { slug: "s1e5-mental-health-in-physical-therapy", season: 1, episode: 5, title: "Integrating Mental Health in Physical Therapy", date: "March 4, 2024", isoDate: "2024-03-04", listenUrl: rss("1371786") },
  { slug: "s1e4-mindful-connections", season: 1, episode: 4, title: "Mindful Connections: Exploring Social Dynamics with a Psychologist", date: "February 19, 2024", isoDate: "2024-02-19", listenUrl: rss("1342126") },
  { slug: "s1e3-beyond-the-summit", season: 1, episode: 3, title: "Beyond the Summit: A Rock Climber's Perspective", date: "February 17, 2024", isoDate: "2024-02-17", listenUrl: rss("1348785") },
  { slug: "s1e2-power-of-transformation", season: 1, episode: 2, title: "The Power of Transformation: Journey with a Fitness Entrepreneur and Life Coach", date: "February 8, 2024", isoDate: "2024-02-08", listenUrl: rss("1336357") },
  { slug: "s1e1-mending-the-miles", season: 1, episode: 1, title: "Mending the Miles: How a Physical Therapist Supports Marathon Runners", date: "February 7, 2024", isoDate: "2024-02-07", listenUrl: rss("1335327") },
];

export const getEpisode = (slug: string) => EPISODES.find((e) => e.slug === slug);

export const relatedEpisodes = (slug: string, limit = 3) =>
  EPISODES.filter((e) => e.slug !== slug).slice(0, limit);

export const SEASONS = [...new Set(EPISODES.map((e) => e.season))].sort(
  (a, b) => b - a,
);

/* -------------------------------- Videos ------------------------------- */

export type VideoCategory = {
  slug: string;
  name: string;
  blurb: string;
  accent: "flame" | "blue" | "magenta" | "mint" | "violet" | "amber";
};

/**
 * The six series published on orlandowalters.com/videos. Individual
 * episode titles are not exposed in that page's markup, so each series
 * links through to the YouTube channel where the videos actually live.
 */
export const VIDEO_CATEGORIES: VideoCategory[] = [
  {
    slug: "stretches",
    name: "Stretches",
    blurb:
      "Guided stretching you can follow along with, for the areas that most often get stiff and sore.",
    accent: "flame",
  },
  {
    slug: "ow-clips",
    name: "OW Clips",
    blurb:
      "Short clips from the practice — quick answers to the questions that come up most in the treatment room.",
    accent: "blue",
  },
  {
    slug: "health-is-wealth",
    name: "Health is Wealth",
    blurb:
      "Longer-form conversations on looking after your health as an investment rather than an afterthought.",
    accent: "mint",
  },
  {
    slug: "pilates-with-dorothy",
    name: "Pilates with Dorothy",
    blurb: "A Pilates series covering controlled, low-impact movement work.",
    accent: "magenta",
  },
  {
    slug: "general-information",
    name: "General Information",
    blurb:
      "Explainers on how physical therapy works, what to expect, and how conditions are assessed.",
    accent: "violet",
  },
  {
    slug: "lifestyle-interviews",
    name: "Lifestyle Interviews",
    blurb:
      "Interviews on movement, training and recovery with people who live it day to day.",
    accent: "amber",
  },
];

export const getVideoCategory = (slug: string) =>
  VIDEO_CATEGORIES.find((c) => c.slug === slug);

export const YOUTUBE_CHANNEL = PRACTICE.social.youtube;
