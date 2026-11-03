"use client";

import type { ReactNode } from "react";
import { AdminGate } from "@/components/AdminGate";
import { AdminShell } from "@/components/AdminShell";

/** Everything in this group needs a confirmed admin session. /login sits outside it. */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <AdminGate>
      <AdminShell>{children}</AdminShell>
    </AdminGate>
  );
}
