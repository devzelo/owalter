"use client";

import { PageHeading } from "@owalter/ui/components/Bits";
import { Chat } from "@/components/portal/Chat";
import { CONVERSATIONS } from "@/lib/data/clinical";

export default function PatientMessagesPage() {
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
