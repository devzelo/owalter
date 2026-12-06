import Link from "next/link";
import {
  CalendarClock,
  CalendarDays,
  Dumbbell,
  FileText,
  HelpCircle,
  Info,
  Image as ImageIcon,
  Inbox,
  LayoutTemplate,
  Library,
  MessageSquareQuote,
  Mic,
  ShieldCheck,
  Stethoscope,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@owalter/ui/components/Badge";
import { Card } from "@owalter/ui/components/Card";

type Module = { title: string; body: string; icon: LucideIcon; href?: string; website?: boolean };

/* The modules the admin portal must cover (Development Agreement §3.5.1).
   Those with an href are built; the rest get their own screen as they are.
   `website`: what the public site shows, gathered under Website. */
export const MODULES: Module[] = [
  { title: "Users", body: "Approve therapists, suspend and reactivate accounts", icon: Users, href: "/users" },
  { title: "Website messages", body: "Read and handle messages from the contact form", icon: Inbox, href: "/messages" },
  { title: "Practice details", body: "Phone, hours, service area, payment, experience and services offered", icon: Info, href: "/practice", website: true },
  { title: "Blog", body: "Create, edit, schedule, publish and unpublish articles", icon: FileText, href: "/blog", website: true },
  { title: "Reviews", body: "The patient reviews the website shows, and their order", icon: MessageSquareQuote, href: "/reviews", website: true },
  { title: "FAQs", body: "The questions and answers on the home page", icon: HelpCircle, href: "/faqs", website: true },
  { title: "Videos", body: "Video series and their YouTube videos", icon: Video, href: "/videos", website: true },
  { title: "Podcast", body: "Episodes of The OW Podcast and their show notes", icon: Mic, href: "/podcast", website: true },
  { title: "Resource Hub", body: "What the Programs and Exercises pages suggest", icon: Library, href: "/resource-hub", website: true },
  { title: "Providers", body: "Therapists' public profiles, and who's in the directory", icon: Stethoscope, href: "/providers", website: true },
  { title: "Pages", body: "Each page's heading, introduction and search-result text", icon: LayoutTemplate, href: "/pages", website: true },
  { title: "Media library", body: "Images and other uploaded media", icon: ImageIcon, website: true },
  { title: "Programs & exercises", body: "The exercise library therapists build home programs from", icon: Dumbbell, href: "/exercises" },
  { title: "Appointments", body: "Every booking across the practice; cancel for the practice", icon: CalendarDays, href: "/appointments" },
  { title: "Visit types", body: "What patients can book, with its length and price", icon: CalendarClock, href: "/visit-types" },
  { title: "Admin team", body: "Invite admins, reset an authenticator, remove access", icon: ShieldCheck, href: "/team" },
];

/** Module cards: a built one opens its screen; a planned one says so. */
export function ModuleGrid({ modules }: { modules: Module[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {modules.map((m) => {
        const content = (
          <Card hover={Boolean(m.href)} className="flex h-full items-start gap-4 p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <m.icon size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-bold">{m.title}</h3>
                {m.href ? <Badge tone="mint">Live</Badge> : <Badge>Planned</Badge>}
              </div>
              <p className="mt-1 text-sm text-ink-500">{m.body}</p>
            </div>
          </Card>
        );
        return (
          <li key={m.title} className="min-w-0">
            {m.href ? (
              <Link href={m.href} className="block h-full rounded-2xl">
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}
