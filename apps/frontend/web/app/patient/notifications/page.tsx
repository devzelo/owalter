"use client";

import { LiveNotificationCenter } from "@/components/portal/LiveNotificationCenter";
import { NotificationCenter } from "@/components/portal/NotificationCenter";
import { api } from "@/lib/api";
import { PATIENT_NOTIFICATIONS } from "@/lib/data/clinical";

export default function PatientNotificationsPage() {
  return api ? (
    <LiveNotificationCenter role="patient" />
  ) : (
    <NotificationCenter notifications={PATIENT_NOTIFICATIONS} role="patient" accent="flame" />
  );
}
