"use client";

import { useEffect, useState } from "react";
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  MonitorUp,
  MessageSquare,
  Settings,
  Users,
  Wifi,
  CheckCircle2,
  AlertTriangle,
  Maximize2,
  Volume2,
  Clock,
  CalendarDays,
  ShieldCheck,
  Camera,
  Hand,
  MoreHorizontal,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { PageHeading, Progress } from "@owalter/ui/components/Bits";
import { SelectInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { APPOINTMENTS } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";

const CHECKS = [
  { label: "Camera", detail: "FaceTime HD Camera", icon: Camera, ok: true },
  { label: "Microphone", detail: "MacBook Pro Microphone", icon: Mic, ok: true },
  { label: "Speakers", detail: "MacBook Pro Speakers", icon: Volume2, ok: true },
  { label: "Connection", detail: "24 Mbps · excellent", icon: Wifi, ok: true },
];

export default function VideoConsultationPage() {
  const { toast } = useToast();
  const [stage, setStage] = useState<"waiting" | "in-call">("waiting");
  const [cam, setCam] = useState(true);
  const [mic, setMic] = useState(true);
  const [share, setShare] = useState(false);
  const [hand, setHand] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [checkProgress, setCheckProgress] = useState(0);

  const session = APPOINTMENTS.find((a) => a.type === "Video consultation")!;

  useEffect(() => {
    const t = setInterval(() => setCheckProgress((p) => Math.min(100, p + 4)), 60);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (stage !== "in-call") return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [stage]);

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
    seconds % 60,
  ).padStart(2, "0")}`;

  /* ------------------------------- In call ------------------------------- */
  if (stage === "in-call") {
    return (
      <>
        <PageHeading
          lead="Video"
          title="Consultation"
          subtitle="Session in progress · end-to-end encrypted"
          crumbs={[
            { label: "Patient", href: "/patient" },
            { label: "Video Consultation" },
          ]}
        />

        <div className="grid gap-4 xl:grid-cols-[1fr_19rem]">
          <div className="overflow-hidden rounded-2xl bg-ink-900 shadow-[var(--shadow-lift)]">
            {/* Stage */}
            <div className="relative min-h-[23rem] w-full bg-blue-950 bg-[radial-gradient(70%_80%_at_85%_10%,rgb(43_91_169/0.45),transparent_70%)] sm:aspect-video sm:min-h-0">
              <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-[0.06]" />

              {/* Remote participant */}
              <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pt-6 pb-24 text-center sm:pb-20">
                <Avatar name={session.therapist} size="2xl" className="ring-4 ring-white/10" />
                <p className="mt-4 font-display text-lg font-bold text-white">
                  {session.therapist}
                </p>
                <p className="text-sm text-ink-300">{session.therapistTitle}</p>
                <Badge tone="mint" dot className="mt-3">
                  Speaking
                </Badge>
              </div>

              {/* Top chrome */}
              <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-black/50 to-transparent p-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex items-center gap-2 rounded-full bg-rose-500 px-3 py-1.5 text-[0.6875rem] font-bold text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    LIVE
                  </span>
                  <span className="rounded-full bg-black/45 px-3 py-1.5 font-display text-[0.8125rem] font-bold text-white tabular-nums">
                    {clock}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[0.6875rem] font-semibold text-white">
                    <ShieldCheck size={12} className="text-mint-400" />
                    Encrypted
                  </span>
                  <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[0.6875rem] font-semibold text-white">
                    <Wifi size={12} className="text-mint-400" />
                    Excellent
                  </span>
                </div>
              </div>

              {/* Self view */}
              <div className="absolute right-4 bottom-4 w-32 overflow-hidden rounded-xl border-2 border-white/15 bg-ink-800 shadow-xl sm:w-44">
                <div className="relative flex aspect-video items-center justify-center">
                  {cam ? (
                    <Avatar name="Jordan Meyer" size="md" />
                  ) : (
                    <VideoOff size={22} className="text-ink-300" />
                  )}
                  <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[0.6875rem] font-bold text-white">
                    {!mic && <MicOff size={9} className="text-rose-400" />}
                    You
                  </span>
                </div>
              </div>

              {hand && (
                <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-amber-500 px-3.5 py-2 text-xs font-bold text-white">
                  <Hand size={14} />
                  Hand raised
                </div>
              )}
            </div>

            {/* Control bar */}
            <div className="flex flex-wrap items-center justify-center gap-2 p-4">
              <button
                onClick={() => setMic((m) => !m)}
                aria-label={mic ? "Mute microphone" : "Unmute microphone"}
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200 hover:scale-105",
                  mic ? "bg-white/10 text-white" : "bg-rose-500 text-white",
                )}
              >
                {mic ? <Mic size={19} /> : <MicOff size={19} />}
              </button>
              <button
                onClick={() => setCam((c) => !c)}
                aria-label={cam ? "Turn camera off" : "Turn camera on"}
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200 hover:scale-105",
                  cam ? "bg-white/10 text-white" : "bg-rose-500 text-white",
                )}
              >
                {cam ? <Video size={19} /> : <VideoOff size={19} />}
              </button>
              <button
                onClick={() => {
                  setShare((s) => !s);
                  toast({
                    title: share ? "Stopped sharing" : "Screen sharing (UI only)",
                    tone: "info",
                  });
                }}
                aria-label="Share screen"
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200 hover:scale-105",
                  share ? "bg-blue-500 text-white" : "bg-white/10 text-white",
                )}
              >
                <MonitorUp size={19} />
              </button>
              <button
                onClick={() => setHand((h) => !h)}
                aria-label="Raise hand"
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200 hover:scale-105",
                  hand ? "bg-amber-500 text-white" : "bg-white/10 text-white",
                )}
              >
                <Hand size={19} />
              </button>
              <button
                aria-label="Open chat"
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white transition-all hover:scale-105"
              >
                <MessageSquare size={19} />
              </button>
              <button
                aria-label="More options"
                className="hidden h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white transition-all hover:scale-105 sm:flex"
              >
                <MoreHorizontal size={19} />
              </button>
              <button
                onClick={() => {
                  setStage("waiting");
                  setSeconds(0);
                  toast({
                    title: "Call ended",
                    body: `Session lasted ${clock}. Notes will appear in your record.`,
                    tone: "success",
                  });
                }}
                className="ml-2 flex h-12 items-center gap-2 rounded-2xl bg-rose-500 px-6 font-bold text-white transition-all duration-200 hover:scale-105 hover:bg-rose-600"
              >
                <PhoneOff size={18} />
                Leave
              </button>
            </div>
          </div>

          {/* Side rail */}
          <div className="min-w-0 space-y-4">
            <Card>
              <CardHeader title="Participants" icon={<Users size={16} />} subtitle="2 in the room" />
              <CardBody className="space-y-3">
                {[
                  { name: session.therapist, role: "Host · therapist", muted: false },
                  { name: "Jordan Meyer", role: "You", muted: !mic },
                ].map((p) => (
                  <div key={p.name} className="flex items-center gap-3">
                    <Avatar name={p.name} size="sm" status="online" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.8125rem] font-bold">{p.name}</p>
                      <p className="truncate text-[0.6875rem] text-ink-500">{p.role}</p>
                    </div>
                    {p.muted ? (
                      <MicOff size={14} className="text-rose-500" />
                    ) : (
                      <Mic size={14} className="text-mint-500" />
                    )}
                  </div>
                ))}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Session agenda" icon={<CalendarDays size={16} />} />
              <CardBody className="space-y-2.5">
                {[
                  { t: "Review the past fortnight", done: true },
                  { t: "Fear-avoidance ladder — step 4", done: true },
                  { t: "Pivoting drill debrief", done: false },
                  { t: "Set homework for next week", done: false },
                ].map((i) => (
                  <div key={i.t} className="flex items-start gap-2.5">
                    <span
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded",
                        i.done ? "bg-mint-500 text-white" : "border-2 border-ink-200",
                      )}
                    >
                      {i.done && <CheckCircle2 size={10} />}
                    </span>
                    <span
                      className={cn(
                        "text-[0.8125rem] leading-snug",
                        i.done ? "text-ink-400 line-through" : "text-ink-700",
                      )}
                    >
                      {i.t}
                    </span>
                  </div>
                ))}
              </CardBody>
            </Card>
          </div>
        </div>
      </>
    );
  }

  /* ----------------------------- Waiting room ---------------------------- */
  return (
    <>
      <PageHeading
        lead="Video"
        title="Consultation"
        subtitle="Check your setup, then join when you're ready"
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Video Consultation" }]}
      />

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {/* Camera preview */}
        <Card className="overflow-hidden">
          <div className="relative min-h-[23rem] w-full bg-blue-950 bg-[radial-gradient(70%_80%_at_85%_10%,rgb(43_91_169/0.45),transparent_70%)] sm:aspect-video sm:min-h-0">
            <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-[0.06]" />
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pt-6 pb-24 text-center sm:pb-20">
              {cam ? (
                <>
                  <Avatar name="Jordan Meyer" size="2xl" className="ring-4 ring-white/10" />
                  <p className="mt-4 text-sm font-bold text-white">Camera preview</p>
                  <p className="mt-1 text-xs text-ink-300">
                    This is how you&apos;ll appear to your therapist
                  </p>
                </>
              ) : (
                <>
                  <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/8">
                    <VideoOff size={30} className="text-ink-300" />
                  </span>
                  <p className="mt-4 text-sm font-bold text-white">Camera is off</p>
                </>
              )}
            </div>

            <div className="absolute top-4 left-4">
              <span className="flex items-center gap-2 rounded-full bg-black/45 px-3 py-1.5 text-[0.6875rem] font-semibold text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Waiting room
              </span>
            </div>

            <button
              aria-label="Fullscreen"
              className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-lg bg-black/45 text-white transition-colors hover:bg-black/65"
            >
              <Maximize2 size={15} />
            </button>

            {/* Pre-flight controls */}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2.5 bg-gradient-to-t from-black/60 to-transparent p-5">
              <button
                onClick={() => setMic((m) => !m)}
                aria-label={mic ? "Mute microphone" : "Unmute microphone"}
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:scale-105",
                  mic ? "bg-white/15 text-white backdrop-blur" : "bg-rose-500 text-white",
                )}
              >
                {mic ? <Mic size={19} /> : <MicOff size={19} />}
              </button>
              <button
                onClick={() => setCam((c) => !c)}
                aria-label={cam ? "Turn camera off" : "Turn camera on"}
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:scale-105",
                  cam ? "bg-white/15 text-white backdrop-blur" : "bg-rose-500 text-white",
                )}
              >
                {cam ? <Video size={19} /> : <VideoOff size={19} />}
              </button>
              <button
                aria-label="Device settings"
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-white backdrop-blur transition-all hover:scale-105"
              >
                <Settings size={19} />
              </button>
            </div>
          </div>

          <CardBody className="border-t border-ink-100">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectInput label="Camera" icon={<Camera size={17} />}>
                <option>FaceTime HD Camera (built-in)</option>
                <option>Logitech C920 HD Pro</option>
                <option>OBS Virtual Camera</option>
              </SelectInput>
              <SelectInput label="Microphone" icon={<Mic size={17} />}>
                <option>MacBook Pro Microphone</option>
                <option>AirPods Pro</option>
                <option>Blue Yeti USB</option>
              </SelectInput>
            </div>
          </CardBody>
        </Card>

        {/* Session panel */}
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title="Upcoming session" icon={<CalendarDays size={16} />} />
            <CardBody>
              <div className="flex items-center gap-3.5">
                <Avatar name={session.therapist} size="lg" status="online" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{session.therapist}</p>
                  <p className="truncate text-xs text-ink-500">{session.therapistTitle}</p>
                  <Badge tone="mint" dot className="mt-1.5">
                    In the room
                  </Badge>
                </div>
              </div>

              <div className="mt-5 rounded-2xl bg-blue-50 p-4">
                <p className="text-[0.8125rem] font-bold text-blue-900">{session.reason}</p>
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-blue-700">
                  <span className="flex items-center gap-1.5">
                    <Clock size={12} />
                    {session.time} · {session.duration} min
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CalendarDays size={12} />
                    {session.day}
                  </span>
                </div>
              </div>

              <Button
                size="lg"
                fullWidth
                className="mt-5"
                onClick={() => {
                  setStage("in-call");
                  toast({
                    title: "You've joined the session",
                    body: `${session.therapist} is already in the room.`,
                    tone: "success",
                  });
                }}
              >
                <Video size={18} />
                Join Call
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-[0.6875rem] text-ink-400">
                <ShieldCheck size={12} className="text-mint-500" />
                End-to-end encrypted · nothing is recorded
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Device check"
              icon={<Settings size={16} />}
              action={
                checkProgress >= 100 ? (
                  <Badge tone="mint" dot>
                    All good
                  </Badge>
                ) : (
                  <Badge tone="amber" dot>
                    Testing
                  </Badge>
                )
              }
            />
            <CardBody>
              {checkProgress < 100 && (
                <div className="mb-4">
                  <Progress value={checkProgress} size="sm" />
                  <p className="mt-1.5 text-[0.6875rem] text-ink-400">
                    Running pre-flight checks…
                  </p>
                </div>
              )}
              <div className="space-y-3">
                {CHECKS.map((c, i) => {
                  const ready = checkProgress >= (i + 1) * 25;
                  return (
                    <div key={c.label} className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                          ready ? "bg-mint-50 text-mint-600" : "bg-ink-100 text-ink-400",
                        )}
                      >
                        <c.icon size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.8125rem] font-bold">{c.label}</p>
                        <p className="truncate text-[0.6875rem] text-ink-500">{c.detail}</p>
                      </div>
                      {ready ? (
                        <CheckCircle2 size={17} className="shrink-0 text-mint-500" />
                      ) : (
                        <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-ink-200 border-t-flame-500" />
                      )}
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>

          <div className="flex gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4">
            <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber-600" />
            <div>
              <p className="text-[0.8125rem] font-bold text-amber-900">
                Not an emergency service
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                If you need urgent medical help, contact your local emergency number
                rather than waiting for this session.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
