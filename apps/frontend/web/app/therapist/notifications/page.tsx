"use client";

import { LiveNotificationCenter } from "@/components/portal/LiveNotificationCenter";
import { NotificationCenter } from "@/components/portal/NotificationCenter";
import { api } from "@/lib/api";
import { THERAPIST_NOTIFICATIONS } from "@/lib/data/clinical";

export default function TherapistNotificationsPage() {
  return api ? (
    <LiveNotificationCenter role="therapist" />
  ) : (
    <NotificationCenter notifications={THERAPIST_NOTIFICATIONS} role="therapist" accent="magenta" />
  );
}
