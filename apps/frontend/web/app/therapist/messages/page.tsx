"use client";

import { PageHeading } from "@owalter/ui/components/Bits";
import { Chat } from "@/components/portal/Chat";
import { LiveMessages } from "@/components/portal/LiveMessages";
import { api } from "@/lib/api";
import { THERAPIST_CONVERSATIONS } from "@/lib/data/clinical";

export default function TherapistMessagesPage() {
  return api ? <LiveMessages role="therapist" /> : <DemoMessages />;
}

/** The client-approved prototype, on sample data. */
function DemoMessages() {
  return (
    <>
      <PageHeading
        title="Messages"
        subtitle="Patient threads, attached to their episode of care"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Messages" }]}
      />
      <Chat conversations={THERAPIST_CONVERSATIONS} accent="magenta" videoHref="/therapist/video" />
    </>
  );
}
