"use client";

import { HelpCircle } from "lucide-react";
import { faqInputSchema, type AdminFaq, type FaqInput } from "@owalter/contracts";
import { TextArea, TextInput } from "@owalter/ui/components/Field";
import { OrderedList, errorsFrom, type ListService } from "@/components/OrderedList";
import { api } from "@/lib/api";

type Form = { question: string; answer: string; published: boolean };

const service: ListService<AdminFaq, FaqInput> | null = api && {
  list: async () => (await api!.adminFaqs()).faqs,
  create: (input) => api!.adminCreateFaq(input),
  update: (id, input) => api!.adminUpdateFaq(id, input),
  reorder: async (ids) => (await api!.adminReorderFaqs({ ids })).faqs,
  remove: (id) => api!.adminDeleteFaq(id),
};

/** The questions and answers on the home page (plan §7.1), in their order. */
export default function FaqsPage() {
  return (
    <OrderedList<AdminFaq, Form, FaqInput>
      title="FAQs"
      subtitle="The questions and answers on the home page, in this order. Search engines read them too."
      noun="question"
      icon={<HelpCircle size={24} />}
      service={service}
      empty={{ question: "", answer: "", published: true }}
      fromItem={(f) => ({ question: f.question, answer: f.answer, published: f.published })}
      validate={(f) => {
        const parsed = faqInputSchema.safeParse(f);
        return parsed.success ? { input: parsed.data } : { errors: errorsFrom(parsed.error.issues) };
      }}
      label={(f) => `"${f.question}"`}
      editorSubtitle="Plain text: one short answer per question."
      renderItem={(f) => (
        <>
          <h2 className="font-display text-base font-bold">{f.question}</h2>
          <p className="mt-1 line-clamp-2 text-sm text-ink-700">{f.answer}</p>
        </>
      )}
      renderFields={(f, set, errors) => (
        <>
          <TextInput name="question" label="Question" maxLength={200} value={f.question} error={errors.question} onChange={(e) => set({ question: e.target.value })} />
          <TextArea name="answer" label="Answer" rows={5} maxLength={2000} value={f.answer} error={errors.answer} onChange={(e) => set({ answer: e.target.value })} />
        </>
      )}
    />
  );
}
