import fs from "node:fs";
import path from "node:path";
import type { Block } from "./blog";

/**
 * An article's body, read at build time on the server. Kept apart from
 * lib/data/blog.ts so the 43 bodies never reach a client bundle.
 */
export function getPostBody(slug: string): Block[] {
  if (!/^[a-z0-9-]+$/.test(slug)) return [];
  const file = path.join(process.cwd(), "content", "blog", `${slug}.json`);
  if (!fs.existsSync(file)) return [];
  return (JSON.parse(fs.readFileSync(file, "utf8")) as { body: Block[] }).body;
}

export type ServicePage = {
  slug: string;
  title: string;
  seoTitle: string;
  excerpt: string;
  image: string | null;
  body: Block[];
};

/** A condition page migrated from the old site's /services/<area>. */
export function getServicePage(area: string): ServicePage | null {
  if (!/^[a-z0-9-]+$/.test(area)) return null;
  const file = path.join(process.cwd(), "content", "services", `${area}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8")) as ServicePage;
}
