"use client";

import { ListVideo, Video } from "lucide-react";
import {
  VIDEO_ACCENTS,
  VIDEO_ACCENT_LABELS,
  videoCategoryInputSchema,
  type AdminVideoCategory,
  type VideoCategoryInput,
} from "@owalter/contracts";
import { Button } from "@owalter/ui/components/Button";
import { SelectInput, TextArea, TextInput } from "@owalter/ui/components/Field";
import { OrderedList, errorsFrom, type ListService } from "@/components/OrderedList";
import { slugify } from "@/lib/slug";
import { api } from "@/lib/api";

type Form = { name: string; slug: string; slugTouched: boolean; blurb: string; accent: string; published: boolean };

const service: ListService<AdminVideoCategory, VideoCategoryInput> | null = api && {
  list: async () => (await api!.adminVideoCategories()).categories,
  create: (input) => api!.adminCreateVideoCategory(input),
  update: (id, input) => api!.adminUpdateVideoCategory(id, input),
  reorder: async (ids) => (await api!.adminReorderVideoCategories({ ids })).categories,
  remove: (id) => api!.adminDeleteVideoCategory(id),
};

/** The colour swatch each series has on the website. */
const SWATCH: Record<(typeof VIDEO_ACCENTS)[number], string> = {
  flame: "bg-flame-500",
  blue: "bg-blue-500",
  magenta: "bg-magenta-500",
  mint: "bg-mint-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
};

/**
 * The website's video series (plan §7.1), in the order /videos shows them.
 * Each series' videos are on its own screen (Videos, on its row).
 */
export default function VideosPage() {
  return (
    <OrderedList<AdminVideoCategory, Form, VideoCategoryInput>
      title="Videos"
      subtitle="The video series on the website, in this order. Open a series' videos to add, arrange or remove them; the videos stay on YouTube."
      noun="series"
      icon={<Video size={24} />}
      service={service}
      empty={{ name: "", slug: "", slugTouched: false, blurb: "", accent: "blue", published: true }}
      fromItem={(c) => ({ name: c.name, slug: c.slug, slugTouched: true, blurb: c.blurb, accent: c.accent, published: c.published })}
      validate={(f) => {
        const parsed = videoCategoryInputSchema.safeParse({ name: f.name, slug: f.slug, blurb: f.blurb, accent: f.accent, published: f.published });
        return parsed.success ? { input: parsed.data } : { errors: errorsFrom(parsed.error.issues) };
      }}
      label={(c) => `the ${c.name} series`}
      editorSubtitle="Name it and say what's in it. Its videos are added from its own screen."
      renderItem={(c) => (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${SWATCH[c.accent]}`} />
            <h2 className="font-display text-base font-bold">{c.name}</h2>
            <span className="text-xs text-ink-500">
              {c.videos.length} {c.videos.length === 1 ? "video" : "videos"} · /videos/{c.slug}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-ink-700">{c.blurb}</p>
        </>
      )}
      rowAction={(c) => (
        <Button variant="outline" size="sm" href={`/videos/series?id=${c.id}`} aria-label={`Videos in the ${c.name} series`}>
          <ListVideo size={13} aria-hidden />
          Videos
        </Button>
      )}
      renderFields={(f, set, errors, item) => {
        // Fixed while it's on the website, so links to it keep working.
        const fixed = Boolean(item?.published);
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              name="name"
              label="Series name"
              maxLength={80}
              value={f.name}
              error={errors.name}
              onChange={(e) => set({ name: e.target.value, ...(f.slugTouched || fixed ? {} : { slug: slugify(e.target.value) }) })}
            />
            <SelectInput name="accent" label="Colour" value={f.accent} error={errors.accent} onChange={(e) => set({ accent: e.target.value })}>
              {VIDEO_ACCENTS.map((a) => (
                <option key={a} value={a}>
                  {VIDEO_ACCENT_LABELS[a]}
                </option>
              ))}
            </SelectInput>
            <TextInput
              name="slug"
              label="Web address"
              wrapClassName="sm:col-span-2"
              hint={fixed ? "Fixed while it's on the website, so links keep working" : `orlandowalters.com/videos/${f.slug || "…"}`}
              readOnly={fixed}
              maxLength={120}
              value={f.slug}
              error={errors.slug}
              onChange={(e) => set({ slug: e.target.value, slugTouched: true })}
            />
            <div className="sm:col-span-2">
              <TextArea name="blurb" label="What's in it" rows={3} maxLength={400} value={f.blurb} error={errors.blurb} onChange={(e) => set({ blurb: e.target.value })} />
            </div>
          </div>
        );
      }}
    />
  );
}
