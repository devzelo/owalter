"use client";

import { CalendarClock } from "lucide-react";
import { VISIT_MODE_LABELS, VISIT_MODES, servicePrice, visitTypeInputSchema, type VisitType, type VisitTypeInput } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { Checkbox, SelectInput, TextArea, TextInput } from "@owalter/ui/components/Field";
import { OrderedList, errorsFrom, type ListService, type ListWords } from "@/components/OrderedList";
import { api } from "@/lib/api";

type Row = VisitType & { published: boolean };
type Form = {
  name: string;
  mode: VisitType["mode"];
  durationMinutes: string;
  price: string;
  priceFrom: boolean;
  paymentNote: string;
  description: string;
  published: boolean;
};

const LENGTHS = Array.from({ length: 16 }, (_, i) => (i + 1) * 15);
const row = (v: VisitType): Row => ({ ...v, published: v.active });

const service: ListService<Row, VisitTypeInput> | null = api && {
  list: async () => (await api!.adminVisitTypes()).visitTypes.map(row),
  create: (input) => api!.adminCreateVisitType(input),
  update: (id, input) => api!.adminUpdateVisitType(id, input),
  reorder: async (ids) => (await api!.adminReorderVisitTypes(ids)).visitTypes.map(row),
};

const WORDS: ListWords = {
  on: "Offered",
  off: "Switched off",
  toggle: "Offer it to patients",
  toggleHint: "Switched off, it takes no new bookings; appointments already made keep their time and price.",
  count: (shown, total) => `${shown} of ${total} offered, in this order.`,
  savedOn: "Patients can book it now.",
  savedOff: "Switched off: it takes no new bookings.",
  empty: () => "Patients can't book until there's a visit type to choose.",
};

/**
 * What patients can book, with its length and price (client feedback
 * 2026-12-03, 2.1-2.2). The practice's own list: therapists choose which
 * ones they offer on their profile.
 */
export default function VisitTypesPage() {
  return (
    <OrderedList<Row, Form, VisitTypeInput>
      title="Visit types"
      subtitle="What patients can book, with its length and price, in the order they're shown. A change applies to new bookings; appointments already made keep theirs."
      noun="visit type"
      icon={<CalendarClock size={24} />}
      service={service}
      words={WORDS}
      empty={{ name: "", mode: "video", durationMinutes: "30", price: "", priceFrom: false, paymentNote: "", description: "", published: true }}
      fromItem={(v) => ({
        name: v.name,
        mode: v.mode,
        durationMinutes: String(v.durationMinutes),
        price: String(v.priceCents / 100),
        priceFrom: v.priceFrom,
        paymentNote: v.paymentNote,
        description: v.description,
        published: v.active,
      })}
      validate={(f) => {
        const dollars = Number(f.price.replace(/[$,\s]/g, ""));
        if (f.price.trim() === "" || !Number.isFinite(dollars)) return { errors: { priceCents: "Enter a price in dollars" } };
        const parsed = visitTypeInputSchema.safeParse({
          name: f.name,
          mode: f.mode,
          durationMinutes: Number(f.durationMinutes),
          priceCents: Math.round(dollars * 100),
          priceFrom: f.priceFrom,
          paymentNote: f.paymentNote,
          description: f.description,
          active: f.published,
        });
        return parsed.success ? { input: parsed.data } : { errors: errorsFrom(parsed.error.issues) };
      }}
      label={(v) => `"${v.name}"`}
      editorSubtitle="Patients see the name, length and price when they book."
      renderItem={(v) => (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-bold">{v.name}</h2>
            <Badge>{VISIT_MODE_LABELS[v.mode]}</Badge>
          </div>
          <p className="mt-1 text-sm text-ink-700">
            {v.durationMinutes} minutes · {servicePrice(v)}
            {v.paymentNote && <span className="text-ink-500"> · {v.paymentNote}</span>}
          </p>
        </>
      )}
      renderFields={(f, set, errors) => (
        <>
          <TextInput name="name" label="Name" maxLength={60} value={f.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectInput label="How" value={f.mode} onChange={(e) => set({ mode: e.target.value as VisitType["mode"] })}>
              {VISIT_MODES.map((m) => (
                <option key={m} value={m}>
                  {VISIT_MODE_LABELS[m]}
                </option>
              ))}
            </SelectInput>
            <SelectInput label="Length" value={f.durationMinutes} error={errors.durationMinutes} onChange={(e) => set({ durationMinutes: e.target.value })}>
              {LENGTHS.map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="grid items-end gap-4 sm:grid-cols-2">
            <TextInput
              name="price"
              label="Price ($)"
              inputMode="decimal"
              value={f.price}
              error={errors.priceCents}
              onChange={(e) => set({ price: e.target.value })}
            />
            <Checkbox label="Show it as “from” this price" checked={f.priceFrom} onChange={(priceFrom) => set({ priceFrom })} />
          </div>
          <TextInput
            name="paymentNote"
            label="Payment note (optional)"
            hint="Shown with the price, such as “Private pay · Medicare Part B and Aetna accepted”"
            maxLength={120}
            value={f.paymentNote}
            error={errors.paymentNote}
            onChange={(e) => set({ paymentNote: e.target.value })}
          />
          <TextArea
            name="description"
            label="Description (optional)"
            rows={2}
            maxLength={240}
            value={f.description}
            error={errors.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </>
      )}
    />
  );
}
