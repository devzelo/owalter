import { Hono } from "hono";
import mongoose from "mongoose";
import { zValidator } from "@hono/zod-validator";
import { SITE_PAGES, checkPageText, pageTextInputSchema, type PageField, type PageText, type PageTextResponse, type SitePageId } from "@owalter/contracts";
import { SiteSetting } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { publicContentLimit } from "./public-limit.js";
import { revalidateSite } from "./revalidate.js";

export const PAGE_TEXT_KEY = "page-text";

const fieldsOf = (page: SitePageId): Record<string, PageField> => SITE_PAGES[page].fields;
const isPage = (id: string): id is SitePageId => Object.hasOwn(SITE_PAGES, id);

/** The admins' text, for pages and fields that still exist. */
async function current(): Promise<PageTextResponse> {
  const doc = (await SiteSetting.findOne({ key: PAGE_TEXT_KEY }).lean()) as { value: PageText; updatedAt?: Date } | null;
  const pages: PageText = {};
  for (const [page, fields] of Object.entries(doc?.value ?? {})) {
    if (!isPage(page)) continue;
    const known = Object.entries(fields).filter(([key]) => key in fieldsOf(page));
    if (known.length) pages[page] = Object.fromEntries(known);
  }
  return { pages, updatedAt: doc?.updatedAt ? doc.updatedAt.toISOString() : null };
}

/** The text admins changed on the website's pages (plan §7.3); everything else shows as built. */
export function publicPageTextRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", publicContentLimit);
  r.get("/", async (c) => c.json(await current()));
  return r;
}

/**
 * Page text (plan §7.1): the headings, introductions and search-result
 * text of the website's pages, edited in the admin portal. Only changes are
 * stored; putting back the original (or sending null) removes the change.
 */
export function adminPageTextRoutes(env: Env) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", async (c) => c.json(await current()));

  r.put("/:page", zValidator("json", pageTextInputSchema, validationHook), async (c) => {
    const page = c.req.param("page");
    if (!isPage(page)) fail(404, "not_found", "There's no such page.");
    const { fields } = c.req.valid("json");
    const problems = Object.entries(checkPageText(page, fields));
    if (problems.length) {
      const [key, problem] = problems[0]!;
      fail(400, "invalid_input", `${fieldsOf(page)[key]?.label ?? key}: ${problem}`);
    }

    // Only the fields sent change, in one atomic update, so two admins editing at once never
    // overwrite each other. Field names hold dots ("hero.title"), which a dotted update path
    // would read as nesting, so the update is a pipeline: $setField / $unsetField take a name
    // literally, and $literal keeps text that starts with "$" from being read as a field path.
    // (Page and field names are both checked against the registry above.)
    let pageExpr: unknown = { $ifNull: [{ $getField: { field: page, input: { $ifNull: ["$value", {}] } } }, {}] };
    for (const [key, text] of Object.entries(fields)) {
      const trimmed = text?.trim() ?? null;
      pageExpr =
        trimmed === null || trimmed === fieldsOf(page)[key]!.original
          ? { $unsetField: { field: key, input: pageExpr } }
          : { $setField: { field: key, input: pageExpr, value: { $literal: trimmed } } };
    }
    await SiteSetting.updateOne(
      { key: PAGE_TEXT_KEY },
      [
        {
          $set: {
            value: { $setField: { field: page, input: { $ifNull: ["$value", {}] }, value: pageExpr } },
            // A pipeline skips Mongoose's casting and timestamps: both set here.
            updatedBy: new mongoose.Types.ObjectId(c.get("user")!.id),
            updatedAt: "$$NOW",
            createdAt: { $ifNull: ["$createdAt", "$$NOW"] },
          },
        },
      ],
      { upsert: true, timestamps: false },
    );
    await audit(c, { action: "admin.page_text_update", outcome: "success", targetType: "page", targetId: page, meta: { fields: Object.keys(fields).join(",") } });
    revalidateSite(env, ["pages"]);
    return c.json(await current());
  });

  return r;
}
