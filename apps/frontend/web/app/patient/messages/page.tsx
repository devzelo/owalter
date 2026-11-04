"use client";

import { PageHeading } from "@owalter/ui/components/Bits";
import { Chat } from "@/components/portal/Chat";
import { LiveMessages } from "@/components/portal/LiveMessages";
import { api } from "@/lib/api";
import { CONVERSATIONS } from "@/lib/data/clinical";

export default function PatientMessagesPage() {
  return api ? <LiveMessages role="patient" /> : <DemoMessages />;
}

/** The client-approved prototype, on sample data. */
function DemoMessages() {
  return (
    <>
      <PageHeading
        title="Messages"
        subtitle="Conversations with your care team, attached to your episode of care"
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Messages" }]}
      />
      <Chat conversations={CONVERSATIONS} accent="flame" videoHref="/patient/video" />
    </>
  );
}
