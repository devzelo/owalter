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
  Maximize2,
  Volume2,
  Clock,
  CalendarDays,
  ShieldCheck,
  Camera,
  FileText,
  Save,
  UserCheck,
  DoorOpen,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { PageHeading, Progress } from "@owalter/ui/components/Bits";
import { SelectInput, TextArea } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { THERAPIST_SCHEDULE } from "@/lib/data/clinical";
import { PATIENTS } from "@/lib/data/people";
import { cn } from "@owalter/ui/lib/utils";

const CHECKS = [
  { label: "Camera", detail: "Logitech C920 HD Pro", icon: Camera },
  { label: "Microphone", detail: "Blue Yeti USB", icon: Mic },
  { label: "Speakers", detail: "Studio Monitors", icon: Volume2 },
  { label: "Connection", detail: "82 Mbps · excellent", icon: Wifi },
];

const WAITING = [
  { name: "Amelia Santos", since: "2 min", reason: "Back pain flare review", ready: true },
  { name: "Nadia Khoury", since: "—", reason: "Home program review", ready: false },
];

export default function TherapistVideoPage() {
  const { toast } = useToast();
  const [stage, setStage] = useState<"waiting" | "in-call">("waiting");
  const [cam, setCam] = useState(true);
  const [mic, setMic] = useState(true);
  const [share, setShare] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [checkProgress, setCheckProgress] = useState(0);
  const [admitted, setAdmitted] = useState<string | null>(null);

  const nextVideo = THERAPIST_SCHEDULE.find((s) => s.type === "Video")!;
  const patient = PATIENTS.find((p) => p.name === (admitted ?? nextVideo.patient));

  useEffect(() => {
    const t = setInterval(() => setCheckProgress((p) => Math.min(100, p + 5)), 55);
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
          subtitle={`In session with ${admitted ?? nextVideo.patient} · end-to-end encrypted`}
          crumbs={[
            { label: "Therapist", href: "/therapist" },
            { label: "Video Consultation" },
          ]}
        />

        <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
          <div className="overflow-hidden rounded-2xl bg-ink-900 shadow-[var(--shadow-lift)]">
            <div className="relative min-h-[23rem] w-full bg-blue-950 bg-[radial-gradient(70%_80%_at_85%_10%,rgb(206_30_134/0.28),transparent_70%)] sm:aspect-video sm:min-h-0">
              <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-[0.06]" />

              <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pt-6 pb-24 text-center sm:pb-20">
                <Avatar
                  name={admitted ?? nextVideo.patient}
                  size="2xl"
                  className="ring-4 ring-white/10"
                />
                <p className="mt-4 font-display text-lg font-bold text-white">
                  {admitted ?? nextVideo.patient}
                </p>
                <p className="text-sm text-ink-300">{patient?.condition}</p>
                <Badge tone="mint" dot className="mt-3">
                  Connected
                </Badge>
              </div>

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
                <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[0.6875rem] font-semibold text-white">
                  <ShieldCheck size={12} className="text-mint-400" />
                  Encrypted
                </span>
              </div>

              <div className="absolute right-4 bottom-4 w-32 overflow-hidden rounded-xl border-2 border-white/15 bg-ink-800 shadow-xl sm:w-44">
                <div className="relative flex aspect-video items-center justify-center">
                  {cam ? (
                    <Avatar name="Dr. Orlando Walters" size="md" />
                  ) : (
                    <VideoOff size={22} className="text-ink-300" />
                  )}
                  <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[0.6875rem] font-bold text-white">
                    {!mic && <MicOff size={9} className="text-rose-400" />}
                    You (host)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 p-4">
              <button
                onClick={() => setMic((m) => !m)}
                aria-label={mic ? "Mute" : "Unmute"}
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:scale-105",
                  mic ? "bg-white/10 text-white" : "bg-rose-500 text-white",
                )}
              >
                {mic ? <Mic size={19} /> : <MicOff size={19} />}
              </button>
              <button
                onClick={() => setCam((c) => !c)}
                aria-label={cam ? "Camera off" : "Camera on"}
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:scale-105",
                  cam ? "bg-white/10 text-white" : "bg-rose-500 text-white",
                )}
              >
                {cam ? <Video size={19} /> : <VideoOff size={19} />}
              </button>
              <button
                onClick={() => {
                  setShare((s) => !s);
                  toast({
                    title: share ? "Stopped sharing" : "Sharing screen (UI only)",
                    tone: "info",
                  });
                }}
                aria-label="Share screen"
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:scale-105",
                  share ? "bg-blue-500 text-white" : "bg-white/10 text-white",
                )}
              >
                <MonitorUp size={19} />
              </button>
              <button
                aria-label="Open chat"
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white transition-all hover:scale-105"
              >
                <MessageSquare size={19} />
              </button>
              <button
                aria-label="Settings"
                className="hidden h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white transition-all hover:scale-105 sm:flex"
              >
                <Settings size={19} />
              </button>
              <button
                onClick={() => {
                  setStage("waiting");
                  setSeconds(0);
                  toast({
                    title: "Session ended",
                    body: `Lasted ${clock}. Your note has been saved to the record.`,
                    tone: "success",
                  });
                }}
                className="ml-2 flex h-12 items-center gap-2 rounded-2xl bg-rose-500 px-6 font-bold text-white transition-all hover:scale-105 hover:bg-rose-600"
              >
                <PhoneOff size={18} />
                End session
              </button>
            </div>
          </div>

          {/* Clinical rail */}
          <div className="min-w-0 space-y-4">
            <Card>
              <CardHeader title="Patient snapshot" icon={<UserCheck size={16} />} />
              <CardBody>
                <div className="flex items-center gap-3">
                  <Avatar name={admitted ?? nextVideo.patient} size="md" status="online" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{admitted ?? nextVideo.patient}</p>
                    <p className="truncate text-xs text-ink-500">{patient?.condition}</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {[
                    { v: `${patient?.progress ?? 0}%`, l: "Recovery" },
                    { v: `${patient?.adherence ?? 0}%`, l: "Adherence" },
                    { v: `${patient?.sessionsDone ?? 0}`, l: "Sessions" },
                    { v: patient?.lastSeen.split(" ")[0] ?? "—", l: "Last seen" },
                  ].map((s) => (
                    <div key={s.l} className="rounded-xl bg-ink-50 py-2.5 text-center">
                      <p className="font-display text-base font-bold">{s.v}</p>
                      <p className="text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-xl border border-ink-100 p-3.5">
                  <p className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                    Last note
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
                    {patient?.notes}
                  </p>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Session note" icon={<FileText size={16} />} />
              <CardBody>
                <TextArea rows={8} placeholder={`S: \nO: \nA: \nP: `} />
                <Button
                  variant="magenta"
                  size="md"
                  fullWidth
                  className="mt-3"
                  onClick={() => toast({ title: "Note saved", body: "Attached to this session.", tone: "success" })}
                >
                  <Save size={15} />
                  Save to record
                </Button>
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
        subtitle="Host controls, waiting room and pre-flight checks"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Video Consultation" }]}
      />

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {/* Preview */}
        <Card className="overflow-hidden">
          <div className="relative min-h-[23rem] w-full bg-blue-950 bg-[radial-gradient(70%_80%_at_85%_10%,rgb(206_30_134/0.28),transparent_70%)] sm:aspect-video sm:min-h-0">
            <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-[0.06]" />
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4 pt-6 pb-24 text-center sm:pb-20">
              {cam ? (
                <>
                  <Avatar name="Dr. Orlando Walters" size="2xl" className="ring-4 ring-white/10" />
                  <p className="mt-4 text-sm font-bold text-white">Camera preview</p>
                  <p className="mt-1 text-xs text-ink-300">
                    This is how your patient will see you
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

            <span className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-black/45 px-3 py-1.5 text-[0.6875rem] font-semibold text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Host · not started
            </span>

            <button
              aria-label="Fullscreen"
              className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-lg bg-black/45 text-white transition-colors hover:bg-black/65"
            >
              <Maximize2 size={15} />
            </button>

            <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2.5 bg-gradient-to-t from-black/60 to-transparent p-5">
              <button
                onClick={() => setMic((m) => !m)}
                aria-label={mic ? "Mute" : "Unmute"}
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl transition-all hover:scale-105",
                  mic ? "bg-white/15 text-white backdrop-blur" : "bg-rose-500 text-white",
                )}
              >
                {mic ? <Mic size={19} /> : <MicOff size={19} />}
              </button>
              <button
                onClick={() => setCam((c) => !c)}
                aria-label={cam ? "Camera off" : "Camera on"}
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
                <option>Logitech C920 HD Pro</option>
                <option>FaceTime HD Camera</option>
              </SelectInput>
              <SelectInput label="Microphone" icon={<Mic size={17} />}>
                <option>Blue Yeti USB</option>
                <option>MacBook Pro Microphone</option>
              </SelectInput>
            </div>
          </CardBody>
        </Card>

        {/* Waiting room */}
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader
              title="Waiting room"
              subtitle="Admit patients when you're ready"
              icon={<DoorOpen size={17} />}
              action={
                <Badge tone="amber" dot>
                  {WAITING.filter((w) => w.ready).length} waiting
                </Badge>
              }
            />
            <CardBody className="space-y-3">
              {WAITING.map((w) => (
                <div
                  key={w.name}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border p-4",
                    w.ready ? "border-mint-100 bg-mint-50/50" : "border-ink-100",
                  )}
                >
                  <Avatar name={w.name} size="md" status={w.ready ? "online" : "offline"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8125rem] font-bold">{w.name}</p>
                    <p className="truncate text-xs text-ink-500">{w.reason}</p>
                    <p className="mt-0.5 text-[0.6875rem] font-semibold text-ink-400">
                      {w.ready ? `Waiting ${w.since}` : "Not joined yet"}
                    </p>
                  </div>
                  <Button
                    variant={w.ready ? "magenta" : "outline"}
                    size="sm"
                    disabled={!w.ready}
                    className={!w.ready ? "opacity-50" : ""}
                    onClick={() => {
                      setAdmitted(w.name);
                      setStage("in-call");
                      toast({
                        title: `${w.name} admitted`,
                        body: "Session has started.",
                        tone: "success",
                      });
                    }}
                  >
                    Admit
                  </Button>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Upcoming session" icon={<CalendarDays size={17} />} />
            <CardBody>
              <div className="rounded-2xl bg-magenta-50 p-4">
                <p className="text-[0.8125rem] font-bold text-magenta-900">
                  {nextVideo.reason}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-magenta-700">
                  <span className="flex items-center gap-1.5">
                    <Clock size={12} />
                    {nextVideo.time} · {nextVideo.duration} min
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Users size={12} />
                    {nextVideo.patient}
                  </span>
                </div>
              </div>
              <Button
                variant="magenta"
                size="lg"
                fullWidth
                className="mt-4"
                onClick={() => {
                  setAdmitted(nextVideo.patient);
                  setStage("in-call");
                  toast({ title: "Session started", tone: "success" });
                }}
              >
                <Video size={18} />
                Start session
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
              icon={<Settings size={17} />}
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
              {checkProgress < 100 && <Progress value={checkProgress} size="sm" className="mb-4" />}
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
                        <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-ink-200 border-t-magenta-500" />
                      )}
                    </div>
                  );
                })}
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
