"use client";

import { MessageSquareQuote } from "lucide-react";
import {
  TESTIMONIAL_LANGUAGES,
  TESTIMONIAL_LANGUAGE_LABELS,
  testimonialInputSchema,
  type AdminTestimonial,
  type TestimonialInput,
} from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { SelectInput, TextArea, TextInput } from "@owalter/ui/components/Field";
import { OrderedList, errorsFrom, type ListService } from "@/components/OrderedList";
import { api } from "@/lib/api";

type Form = { name: string; quote: string; language: string; translation: string; published: boolean };

const service: ListService<AdminTestimonial, TestimonialInput> | null = api && {
  list: async () => (await api!.adminTestimonials()).testimonials,
  create: (input) => api!.adminCreateTestimonial(input),
  update: (id, input) => api!.adminUpdateTestimonial(id, input),
  reorder: async (ids) => (await api!.adminReorderTestimonials({ ids })).testimonials,
  remove: (id) => api!.adminDeleteTestimonial(id),
};

/**
 * The reviews the website shows (plan §7.1), in their order: the home page
 * and For patients show them one at a time, the Reviews page all of them,
 * and the sign-in pages the first.
 */
export default function ReviewsPage() {
  return (
    <OrderedList<AdminTestimonial, Form, TestimonialInput>
      title="Reviews"
      subtitle="Patient reviews on the website, in the reviewer's own words. The first one also appears beside sign-in. Only add a review the person agreed to share."
      noun="review"
      icon={<MessageSquareQuote size={24} />}
      service={service}
      empty={{ name: "", quote: "", language: "en", translation: "", published: true }}
      fromItem={(t) => ({ name: t.name, quote: t.quote, language: t.language, translation: t.translation ?? "", published: t.published })}
      validate={(f) => {
        const parsed = testimonialInputSchema.safeParse({ ...f, translation: f.translation.trim() || null });
        return parsed.success ? { input: parsed.data } : { errors: errorsFrom(parsed.error.issues) };
      }}
      label={(t) => `the review by ${t.name}`}
      editorSubtitle="Quote it exactly as written. No star ratings or counts are shown."
      renderItem={(t) => (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-bold">{t.name}</h2>
            <Badge tone="neutral">{TESTIMONIAL_LANGUAGE_LABELS[t.language]}</Badge>
          </div>
          <p lang={t.language} className="mt-1 line-clamp-2 text-sm text-ink-700">
            {t.quote}
          </p>
          {t.translation && <p className="mt-1 line-clamp-1 text-xs text-ink-500">Translation: {t.translation}</p>}
        </>
      )}
      renderFields={(f, set, errors) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput name="name" label="Reviewer" hint="As they agreed to be shown, e.g. a first name and initial" maxLength={80} value={f.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} />
          <SelectInput name="language" label="Written in" value={f.language} error={errors.language} onChange={(e) => set({ language: e.target.value })}>
            {TESTIMONIAL_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {TESTIMONIAL_LANGUAGE_LABELS[l]}
              </option>
            ))}
          </SelectInput>
          <div className="sm:col-span-2">
            <TextArea name="quote" label="Review" rows={4} maxLength={1200} value={f.quote} error={errors.quote} onChange={(e) => set({ quote: e.target.value })} />
          </div>
          {f.language !== "en" && (
            <div className="sm:col-span-2">
              <TextArea
                name="translation"
                label="English translation"
                hint="Shown under the original, marked as a translation"
                rows={3}
                maxLength={1200}
                value={f.translation}
                error={errors.translation}
                onChange={(e) => set({ translation: e.target.value })}
              />
            </div>
          )}
        </div>
      )}
    />
  );
}
