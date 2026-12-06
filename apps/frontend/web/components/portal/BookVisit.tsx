"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Clock, Home, Languages, MapPin, Video } from "lucide-react";
import { serviceName, servicePrice, type TherapistListing } from "@owalter/contracts";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Badge } from "@owalter/ui/components/Badge";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody } from "@owalter/ui/components/Card";
import { useToast } from "@owalter/ui/components/Toast";
import { BookingModal } from "@/components/portal/BookingModal";
import { usePractice } from "@/components/practice/PracticeProvider";
import { formatDay, formatTime } from "@/lib/appointments";

/**
 * Booking when the practice has one provider (client feedback 2026-12-03,
 * 1.9, 2.3): straight to their visit types, with no directory, comparison
 * or price filter. A second listed provider brings the directory back.
 */
export function BookVisit({ therapist }: { therapist: TherapistListing }) {
  const router = useRouter();
  const { toast } = useToast();
  const practice = usePractice();
  const [booking, setBooking] = useState<string | null>(null);
  const next = therapist.nextAvailableAt ? new Date(therapist.nextAvailableAt) : null;

  return (
    <>
      <PageHeading
        title="Book a visit"
        subtitle={`With ${therapist.name}: in your home or by video. ${practice.payment.summary}.`}
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Book a visit" }]}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          {therapist.services.map((s) => (
            <Card key={s.id}>
              <CardBody className="flex flex-wrap items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  {s.type === "video" ? <Video size={20} aria-hidden /> : <Home size={20} aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-bold text-ink-900">{serviceName(s)}</h2>
                  <p className="mt-0.5 text-sm text-ink-600">
                    {s.durationMinutes} minutes · {s.type === "video" ? "By secure video" : "In your home"}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-display text-xl font-bold text-ink-900">{servicePrice(s)}</p>
                  <Button variant="primary" size="md" pill onClick={() => setBooking(s.id)} aria-label={`Book ${serviceName(s)}`}>
                    <CalendarCheck size={16} aria-hidden />
                    Book
                  </Button>
                </div>
              </CardBody>
            </Card>
          ))}
          {therapist.services.length === 0 && (
            <Card>
              <CardBody>
                <p className="text-sm text-ink-600">
                  Online booking isn&apos;t open right now. Please call the practice on {practice.phone}.
                </p>
              </CardBody>
            </Card>
          )}
        </div>

        <aside className="min-w-0">
          <Card>
            <CardBody>
              <div className="flex items-center gap-4">
                <Avatar name={therapist.name} size="lg" />
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold text-ink-900">{therapist.name}</p>
                  <p className="text-sm text-ink-600">{therapist.title}</p>
                </div>
              </div>
              {therapist.bio && <p className="mt-4 text-sm leading-relaxed text-ink-700">{therapist.bio}</p>}
              <ul className="mt-4 space-y-2 text-sm text-ink-700">
                {therapist.location && (
                  <li className="flex items-center gap-2.5">
                    <MapPin size={15} className="shrink-0 text-accent" aria-hidden />
                    {therapist.location}
                  </li>
                )}
                {next && (
                  <li className="flex items-center gap-2.5">
                    <Clock size={15} className="shrink-0 text-accent" aria-hidden />
                    Next opening: {formatDay(next)} at {formatTime(next)}
                  </li>
                )}
                {therapist.languages.length > 0 && (
                  <li className="flex items-center gap-2.5">
                    <Languages size={15} className="shrink-0 text-accent" aria-hidden />
                    {therapist.languages.join(", ")}
                  </li>
                )}
              </ul>
              {therapist.focusAreas.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {therapist.focusAreas.map((f) => (
                    <Badge key={f}>{f}</Badge>
                  ))}
                </div>
              )}
              {!therapist.acceptingPatients && (
                <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Not taking new patients right now.</p>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>

      <BookingModal
        open={booking !== null}
        therapist={therapist}
        initialServiceId={booking ?? undefined}
        onClose={() => setBooking(null)}
        onDone={() => {
          setBooking(null);
          toast({ title: "Visit requested", body: `${therapist.name} will confirm your time shortly.`, tone: "success" });
          router.push("/patient/appointments");
        }}
      />
    </>
  );
}
