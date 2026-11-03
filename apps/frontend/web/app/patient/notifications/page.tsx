"use client";

import { NotificationCenter } from "@/components/portal/NotificationCenter";
import { PATIENT_NOTIFICATIONS } from "@/lib/data/clinical";

export default function PatientNotificationsPage() {
  return (
    <NotificationCenter
      notifications={PATIENT_NOTIFICATIONS}
      role="patient"
      accent="flame"
    />
  );
}
