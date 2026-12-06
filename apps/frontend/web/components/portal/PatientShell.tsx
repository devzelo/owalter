"use client";

import {
  LayoutDashboard,
  CalendarDays,
  CalendarPlus,
  Search,
  MessageSquare,
  Video,
  ClipboardList,
  Dumbbell,
  Bell,
  User,
  Settings,
} from "lucide-react";
import { AppShell, type NavGroup } from "./AppShell";
import { PortalGate } from "./PortalGate";
import { api } from "@/lib/api";
import { CURRENT_PATIENT } from "@/lib/data/people";
import { PATIENT_NOTIFICATIONS } from "@/lib/data/clinical";

/* Icon components can't cross the server→client boundary as props, so the
   nav config lives here alongside the shell that consumes it. */
const GROUPS: NavGroup[] = [
  {
    items: [
      { label: "Dashboard", short: "Home", href: "/patient", icon: LayoutDashboard },
      { label: "My Appointments", short: "Sessions", href: "/patient/appointments", icon: CalendarDays, badge: 4 },
      // Live, the practice books with its own provider (client feedback 2026-12-03, 1.9); the demo keeps its directory.
      api
        ? { label: "Book a visit", short: "Book", href: "/patient/find-therapist", icon: CalendarPlus }
        : { label: "Find Therapist", short: "Therapists", href: "/patient/find-therapist", icon: Search },
    ],
  },
  {
    title: "Care",
    items: [
      { label: "Messages", href: "/patient/messages", icon: MessageSquare, badge: 3 },
      { label: "Video Consultation", short: "Video", href: "/patient/video", icon: Video },
      { label: "Programs", href: "/patient/programs", icon: ClipboardList },
      { label: "Exercises", href: "/patient/exercises", icon: Dumbbell },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Notifications", href: "/patient/notifications", icon: Bell, badge: 3 },
      { label: "Profile", href: "/patient/profile", icon: User },
      { label: "Settings", href: "/patient/settings", icon: Settings },
    ],
  },
];

export function PatientShell({ children }: { children: React.ReactNode }) {
  return (
    <PortalGate role="patient">
      {({ user, signOut }) => (
        <AppShell
          groups={GROUPS}
          role="patient"
          accent="flame"
          mode={user ? "live" : "demo"}
          onSignOut={signOut}
          user={
            user
              ? { name: user.name, subtitle: "Patient" }
              : { name: CURRENT_PATIENT.name, subtitle: "Patient · Week 9" }
          }
          notifications={user ? [] : PATIENT_NOTIFICATIONS}
        >
          {children}
        </AppShell>
      )}
    </PortalGate>
  );
}
