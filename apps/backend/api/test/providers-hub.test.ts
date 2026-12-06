import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  adminProviderResponseSchema,
  adminProvidersResponseSchema,
  apiErrorSchema,
  notificationsResponseSchema,
  publicBookingResponseSchema,
  resourceHubResponseSchema,
  therapistProfileResponseSchema,
  therapistsResponseSchema,
} from "@owalter/contracts";
import {
  AdminUser,
  Article,
  AuditLog,
  Notification,
  PodcastEpisode,
  RateLimit,
  SiteSetting,
  TherapistProfile,
  User,
  VideoCategory,
  WebSession,
  connectDb,
  disconnectDb,
  hashPassword,
} from "@owalter/db";
import { createApp } from "../src/app.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { totp } from "../src/auth/totp.js";
import { importSiteContent } from "../src/content/import-site-content.js";
import { importArticles } from "../src/content/import-articles.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import { backgroundSettled } from "../src/lib/background.js";
import { createSecretBox } from "../src/lib/secret-box.js";
import { createTestVisitTypes } from "./visit-types.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const REVALIDATE = { WEB_REVALIDATE_URL: "https://web.example.com/api/revalidate", REVALIDATE_SECRET: "synthetic-revalidate-secret-0123456789" };
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN, ...REVALIDATE });
const app = createApp(env, { mailer: { send: async () => undefined } });
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };
const PASSWORD = "Synthetic-Pass-2026";
const PEOPLE = { doc: "doc.providers@example.com", newDoc: "new.providers@example.com", patient: "patient.providers@example.com" };

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
let admin = "";
const ids: Record<keyof typeof PEOPLE, string> = { doc: "", newDoc: "", patient: "" };
const cookies: Record<keyof typeof PEOPLE, string> = { doc: "", newDoc: "", patient: "" };

const send = (method: string, url: string, body?: unknown, cookie?: string) =>
  app.request(url, {
    method,
    headers: {
      origin: /^\/(auth\/)?admin(\/|$)/.test(url) ? ADMIN_ORIGIN : ORIGIN,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const errorOf = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const cookieFrom = (res: Response, name: string) => (res.headers.get("set-cookie") ?? "").match(new RegExp(`${name}=[^;]+`))![0];

const PROFILE = {
  title: "Physical Therapist",
  bio: "Synthetic bio.",
  location: "Synthetic Clinic",
  languages: ["English"],
  focusAreas: ["Knee"],
  experienceYears: 8,
  education: "Synthetic University, DPT",
  acceptingPatients: true,
  listed: true,
};
const providers = async () => adminProvidersResponseSchema.parse(await (await send("GET", "/admin/providers", undefined, admin)).json()).providers;
const edit = async (who: keyof typeof PEOPLE, changes: Record<string, unknown>) =>
  send("PUT", `/admin/providers/${ids[who]}`, { ...PROFILE, ...changes }, admin);
const directory = async () => therapistsResponseSchema.parse(await (await send("GET", "/therapists", undefined, cookies.patient)).json()).therapists.map((t) => t.id);
const bookingWidget = async () => publicBookingResponseSchema.parse(await (await send("GET", "/public/booking")).json()).therapists.map((t) => t.id);
const events = async (who: keyof typeof PEOPLE) =>
  notificationsResponseSchema.parse(await (await send("GET", "/notifications", undefined, cookies[who])).json()).notifications.map((n) => n.event);

beforeAll(async () => {
  memory = await startMemoryDb("test-providers-hub");
  await connectDb(memory.uri("owalter-test-providers-hub"));
  await createTestVisitTypes();
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), AdminUser.init(), User.init(), TherapistProfile.init(), SiteSetting.init()]);
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([
    RateLimit.deleteMany({}),
    WebSession.deleteMany({}),
    AuditLog.deleteMany({}),
    Notification.deleteMany({}),
    User.deleteMany({}),
    TherapistProfile.deleteMany({}),
    SiteSetting.deleteMany({}),
  ]);
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  admin = cookieFrom(await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) }), "ow_admin_session");

  const password = await hashPassword(PASSWORD);
  const make = async (key: keyof typeof PEOPLE, name: string, userType: "patient" | "doctor", status = "approved") => {
    ids[key] = String((await User.create({ name, email: PEOPLE[key], password, userType, status, isVerified: true }))._id);
  };
  await make("doc", "Dr. Listed Synthetic", "doctor");
  await make("newDoc", "Dr. Pending Synthetic", "doctor", "pending");
  await make("patient", "Riley Synthetic", "patient");
  await TherapistProfile.create({
    userId: ids.doc,
    ...PROFILE,
    discipline: "Physical therapy",
    timeZone: "America/New_York",
    availability: [{ day: 1, from: "09:00", to: "17:00" }],
    visitTypeIds: ["in-person-45"],
  });
  for (const key of Object.keys(PEOPLE) as (keyof typeof PEOPLE)[]) {
    cookies[key] = cookieFrom(await send("POST", "/auth/login", { email: PEOPLE[key], password: PASSWORD }), "ow_session");
  }
});

afterEach(() => vi.restoreAllMocks());

describe("providers in the admin portal (plan §7.1)", () => {
  it("lists every therapist with why patients can or can't book them", async () => {
    const list = await providers();
    expect(list.map((p) => [p.name, p.notListedBecause])).toEqual([
      ["Dr. Listed Synthetic", []],
      ["Dr. Pending Synthetic", ["not_approved", "no_hours", "no_services"]],
    ]);
    expect(list[0]).toMatchObject({ discipline: "Physical therapy", bio: "Synthetic bio.", listed: true });
  });

  it("corrects a profile, and the therapist is told", async () => {
    const res = await edit("doc", { bio: "Synthetic bio, corrected by the practice." });
    expect(adminProviderResponseSchema.parse(await res.json()).provider.bio).toBe("Synthetic bio, corrected by the practice.");
    const own = therapistProfileResponseSchema.parse(await (await send("GET", "/therapist/profile", undefined, cookies.doc)).json()).profile;
    expect(own).toMatchObject({ bio: "Synthetic bio, corrected by the practice.", listed: true });
    // Hours and services are untouched.
    expect(own.services).toHaveLength(1);
    expect(own.availability).toHaveLength(1);
    expect(await events("doc")).toEqual(["account.profile_edited"]);
    const entry = await AuditLog.findOne({ action: "admin.provider_update" }).lean();
    expect(entry).toMatchObject({ targetId: ids.doc, meta: { fields: "bio" } });

    // Saving with nothing changed tells no one and logs nothing.
    await edit("doc", { bio: "Synthetic bio, corrected by the practice." });
    expect(await AuditLog.countDocuments({ action: "admin.provider_update" })).toBe(1);
  });

  it("never puts back what the other side changed after a form was opened (QA F10)", async () => {
    const own = async () => therapistProfileResponseSchema.parse(await (await send("GET", "/therapist/profile", undefined, cookies.doc)).json()).profile;
    const opened = (await providers()).find((p) => p.id === ids.doc)!.updatedAt;
    const theirs = await own();
    await new Promise((r) => setTimeout(r, 5));

    // The therapist stops taking new patients...
    const { availability, visitTypeIds, timeZone, title, bio, location, languages, focusAreas, experienceYears, education } = theirs;
    const mine = { availability, visitTypeIds, timeZone, title, bio, location, languages, focusAreas, experienceYears, education };
    const paused = await send("PUT", "/therapist/profile", { ...mine, acceptingPatients: false, since: theirs.updatedAt }, cookies.doc);
    expect(paused.status).toBe(200);

    // ...then the admin saves a bio fix from the page they opened earlier: refused, not overwritten.
    const stale = await edit("doc", { bio: "Synthetic bio, edited from an old page.", since: opened });
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).message).toContain("changed this profile after you opened it");
    expect((await own()).acceptingPatients).toBe(false);

    // Reopened, the admin's save goes through; the therapist's old page is now the stale one.
    const fresh = (await providers()).find((p) => p.id === ids.doc)!.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    expect((await edit("doc", { bio: "Synthetic bio, edited after reloading.", acceptingPatients: false, since: fresh })).status).toBe(200);
    const late = await send("PUT", "/therapist/profile", { ...mine, acceptingPatients: true, since: theirs.updatedAt }, cookies.doc);
    expect(late.status).toBe(409);
    expect((await errorOf(late)).message).toContain("The practice changed your profile");
  });

  it("the therapist only looking at their profile doesn't block the admin's save", async () => {
    const opened = (await providers()).find((p) => p.id === ids.doc)!.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    expect((await send("GET", "/therapist/profile", undefined, cookies.doc)).status).toBe(200);
    expect((await providers()).find((p) => p.id === ids.doc)!.updatedAt).toBe(opened);
    expect((await edit("doc", { bio: "Synthetic bio after the therapist looked.", since: opened })).status).toBe(200);
  });

  it("takes a therapist out of the directory and the booking widget, and back", async () => {
    expect(await directory()).toEqual([ids.doc]);
    expect(await bookingWidget()).toEqual([ids.doc]);

    const hidden = adminProviderResponseSchema.parse(await (await edit("doc", { listed: false })).json()).provider;
    expect(hidden.notListedBecause).toEqual(["hidden"]);
    expect(await directory()).toEqual([]);
    expect(await bookingWidget()).toEqual([]);
    expect((await send("GET", `/public/therapists/${ids.doc}/slots?serviceId=in-person-45`)).status).toBe(404);
    const booking = await send("POST", "/appointments", { therapistId: ids.doc, serviceId: "in-person-45", startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString() }, cookies.patient);
    expect(booking.status).toBe(404);
    expect(therapistProfileResponseSchema.parse(await (await send("GET", "/therapist/profile", undefined, cookies.doc)).json()).profile.listed).toBe(false);

    // The therapist's own save doesn't put them back.
    const { profile } = therapistProfileResponseSchema.parse(await (await send("GET", "/therapist/profile", undefined, cookies.doc)).json());
    const { id: _id, name: _name, discipline: _d, registrationNumber: _r, listed: _l, ...mine } = profile;
    await send("PUT", "/therapist/profile", { ...mine, listed: true }, cookies.doc);
    expect(await directory()).toEqual([]);

    await edit("doc", { listed: true });
    expect(await directory()).toEqual([ids.doc]);
    expect(await events("doc")).toEqual(["account.listed", "account.unlisted"]);
  });

  it("is for admins, about therapists only", async () => {
    expect((await send("PUT", `/admin/providers/${ids.patient}`, PROFILE, admin)).status).toBe(404);
    expect((await send("GET", "/admin/providers/0123456789abcdef01234567", undefined, admin)).status).toBe(404);
    expect((await edit("doc", { bio: "x".repeat(2001) })).status).toBe(400);
    expect((await send("GET", "/admin/providers")).status).toBe(401);
    expect((await send("GET", "/admin/providers", undefined, cookies.doc)).status).toBe(401);
  });
});

describe("the Resource Hub (plan §7.1)", () => {
  beforeEach(async () => {
    await Promise.all([Article.deleteMany({}), PodcastEpisode.deleteMany({}), VideoCategory.deleteMany({})]);
    await importArticles();
    await importSiteContent();
  });

  it("starts from the migrated links, every area in order", async () => {
    const { hub } = resourceHubResponseSchema.parse(await (await send("GET", "/public/resource-hub")).json());
    expect(hub.areas.map((a) => a.id)).toEqual(["head-neck", "shoulder-arm", "back-sciatica", "knee-hip", "foot-ankle"]);
    expect(hub.areas[2]!.posts).toEqual(["causes-of-lower-back-pain-and-sciatica-part-1", "how-to-handle-lower-back-pain-sciatica", "what-happens-when-you-have-a-weak-core"]);
    expect(hub.exerciseSeries).toEqual(["stretches", "pilates-with-dorothy"]);
    expect((await importSiteContent()).resourceHub).toEqual({ added: 0, skipped: true, invalid: 0 });
  });

  it("saves what an admin picks, only things that exist, and refreshes the site", async () => {
    const calls: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      calls.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 200 });
    });
    const { hub } = resourceHubResponseSchema.parse(await (await send("GET", "/admin/resource-hub", undefined, admin)).json());
    // Sent in another order: stored in the areas' own.
    const changed = { areas: [...hub.areas].reverse().map((a) => (a.id === "foot-ankle" ? { ...a, posts: ["4-ways-to-avoid-core-muscle-injury"] } : a)), exerciseSeries: ["stretches"] };
    const saved = resourceHubResponseSchema.parse(await (await send("PUT", "/admin/resource-hub", changed, admin)).json());
    expect(saved.hub.areas.map((a) => a.id)).toEqual(hub.areas.map((a) => a.id));
    expect(saved.hub.areas[4]!.posts).toEqual(["4-ways-to-avoid-core-muscle-injury"]);
    expect(saved.hub.exerciseSeries).toEqual(["stretches"]);
    await backgroundSettled();
    expect(calls).toEqual([{ tags: ["resource-hub"] }]);
    expect(await AuditLog.countDocuments({ action: "admin.resource_hub_update" })).toBe(1);

    const unknown = await send("PUT", "/admin/resource-hub", { ...changed, exerciseSeries: ["no-such-series"] }, admin);
    expect(unknown.status).toBe(400);
    expect((await errorOf(unknown)).message).toContain("no-such-series");
    for (const bad of [
      { ...changed, areas: changed.areas.slice(1) },
      { ...changed, areas: [...changed.areas, changed.areas[0]] },
      { ...changed, exerciseSeries: ["stretches", "stretches"] },
    ]) {
      expect((await send("PUT", "/admin/resource-hub", bad, admin)).status).toBe(400);
    }
    expect((await send("PUT", "/admin/resource-hub", changed)).status).toBe(401);
  });
});
