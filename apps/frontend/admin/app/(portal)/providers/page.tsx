"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Stethoscope } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { NOT_LISTED_LABELS, type AdminProvider } from "@owalter/contracts";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading } from "@owalter/ui/components/Bits";
import { Card } from "@owalter/ui/components/Card";
import { api } from "@/lib/api";

/**
 * Provider profiles (plan §7.1): every therapist, as patients see them, and
 * whether patients can find and book them, with the reasons when they can't.
 */
export default function ProvidersPage() {
  const [providers, setProviders] = useState<AdminProvider[]>([]);
  const [loading, setLoading] = useState(Boolean(api));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!api) return;
    api
      .adminProviders()
      .then(({ providers: list }) => setProviders(list))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        else setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      })
      .finally(() => setLoading(false));
  }, []);

  const bookable = providers.filter((p) => p.notListedBecause.length === 0).length;

  return (
    <>
      <PageHeading
        title="Providers"
        subtitle="Each therapist's public profile, and whether patients can find and book them. Approving accounts is in Users; hours, services and prices are each therapist's own."
      />
      <Card>
        {!loading && !error && providers.length > 0 && (
          <p className="border-b border-ink-100 px-4 py-3 text-xs text-ink-500 sm:px-5">
            {bookable} of {providers.length} bookable by patients.
          </p>
        )}
        {error ? (
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        ) : loading ? (
          <p className="p-6 text-sm text-ink-500">Loading providers…</p>
        ) : providers.length === 0 ? (
          <EmptyState icon={<Stethoscope size={24} />} title="No therapists yet" body="Therapists who sign up and confirm their email appear here." />
        ) : (
          <ul className="divide-y divide-ink-100">
            {providers.map((p) => (
              <li key={p.id}>
                <Link href={`/providers/edit?id=${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 transition-colors hover:bg-ink-50 sm:p-5">
                  <Avatar name={p.name} size="md" />
                  <div className="min-w-[12rem] flex-1">
                    <h2 className="font-display text-base font-bold text-ink-900">{p.name}</h2>
                    <p className="mt-0.5 text-xs text-ink-500">{[p.title || p.discipline, p.location].filter(Boolean).join(" · ") || "No profile details yet"}</p>
                    {p.notListedBecause.length > 0 && (
                      <p className="mt-1 text-xs text-amber-700">{p.notListedBecause.map((r) => NOT_LISTED_LABELS[r]).join(" · ")}</p>
                    )}
                  </div>
                  {p.notListedBecause.length === 0 ? (
                    <Badge tone="mint" dot>
                      Bookable
                    </Badge>
                  ) : (
                    <Badge tone={p.notListedBecause.includes("hidden") ? "rose" : "amber"} dot>
                      {p.notListedBecause.includes("hidden") ? "Out of the directory" : "Not bookable"}
                    </Badge>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
