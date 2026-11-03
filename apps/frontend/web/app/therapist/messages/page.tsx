"use client";

import { PageHeading } from "@owalter/ui/components/Bits";
import { Chat } from "@/components/portal/Chat";
import { THERAPIST_CONVERSATIONS } from "@/lib/data/clinical";

export default function TherapistMessagesPage() {
  return (
    <>
      <PageHeading
        title="Messages"
        subtitle="Patient threads, attached to their episode of care"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Messages" }]}
      />
      <Chat
        conversations={THERAPIST_CONVERSATIONS}
        accent="magenta"
        videoHref="/therapist/video"
      />
    </>
  );
}
