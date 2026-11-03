"use client";

import { NotificationCenter } from "@/components/portal/NotificationCenter";
import { THERAPIST_NOTIFICATIONS } from "@/lib/data/clinical";

export default function TherapistNotificationsPage() {
  return (
    <NotificationCenter
      notifications={THERAPIST_NOTIFICATIONS}
      role="therapist"
      accent="magenta"
    />
  );
}
