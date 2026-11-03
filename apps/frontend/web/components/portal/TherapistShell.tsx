"use client";

import {
  LayoutDashboard,
  CalendarDays,
  Users,
  MessageSquare,
  CalendarRange,
  ClipboardList,
  Dumbbell,
  Wallet,
  BarChart3,
  Video,
  Bell,
  User,
  Settings,
} from "lucide-react";
import { Hourglass } from "lucide-react";
import { AppShell, type NavGroup } from "./AppShell";
import { PortalGate } from "./PortalGate";
import { CURRENT_THERAPIST } from "@/lib/data/people";
import { THERAPIST_NOTIFICATIONS } from "@/lib/data/clinical";

const GROUPS: NavGroup[] = [
  {
    items: [
      { label: "Dashboard", short: "Home", href: "/therapist", icon: LayoutDashboard },
      { label: "Appointments", short: "Sessions", href: "/therapist/appointments", icon: CalendarDays, badge: 6 },
      { label: "Patients", href: "/therapist/patients", icon: Users },
      { label: "Calendar", href: "/therapist/calendar", icon: CalendarRange },
    ],
  },
  {
    title: "Care delivery",
    items: [
      { label: "Messages", href: "/therapist/messages", icon: MessageSquare, badge: 4 },
      { label: "Video Consultation", short: "Video", href: "/therapist/video", icon: Video },
      { label: "Programs", href: "/therapist/programs", icon: ClipboardList },
      { label: "Exercises", href: "/therapist/exercises", icon: Dumbbell },
    ],
  },
  {
    title: "Practice",
    items: [
      { label: "Earnings", href: "/therapist/earnings", icon: Wallet },
      { label: "Reports", href: "/therapist/reports", icon: BarChart3 },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Notifications", href: "/therapist/notifications", icon: Bell, badge: 3 },
      { label: "Profile", href: "/therapist/profile", icon: User },
      { label: "Settings", href: "/therapist/settings", icon: Settings },
    ],
  },
];

export function TherapistShell({ children }: { children: React.ReactNode }) {
  return (
    <PortalGate role="therapist">
      {({ user, signOut }) => (
        <AppShell
          groups={GROUPS}
          role="therapist"
          accent="magenta"
          mode={user ? "live" : "demo"}
          onSignOut={signOut}
          user={
            user
              ? { name: user.name, subtitle: "Therapist" }
              : { name: CURRENT_THERAPIST.name, subtitle: CURRENT_THERAPIST.title }
          }
          notifications={user ? [] : THERAPIST_NOTIFICATIONS}
          notice={
            user?.pendingApproval ? (
              <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3">
                <Hourglass size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
                <p className="text-xs leading-relaxed text-amber-700">
                  <span className="font-bold">Your account is waiting for approval.</span> You can set
                  up your profile and hours now. Patients can&apos;t book you until the practice
                  approves your account.
                </p>
              </div>
            ) : undefined
          }
        >
          {children}
        </AppShell>
      )}
    </PortalGate>
  );
}
