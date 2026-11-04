import type { Block } from "@/lib/data/blog";
import privacy from "@/content/legal/privacy.json";
import terms from "@/content/legal/terms.json";
import notice from "@/content/legal/notice-of-privacy-practices.json";

/**
 * The legal pages (plan §5.1). Their text is the practice's, not ours: each
 * file in content/legal starts empty and the page says the document is being
 * finalized. To publish one, put the practice's text in `blocks` (the blog's
 * format: p, h2, h3, ul, ol; tools/migrate-old-site/extract.py converts HTML)
 * and set `updated` to its effective date. From then on the page is indexed
 * and listed in the sitemap.
 */
export type LegalDoc = {
  path: string;
  title: string;
  description: string;
  updated: string | null;
  blocks: Block[];
};

export const LEGAL_DOCS = {
  privacy: { path: "/privacy", ...privacy } as LegalDoc,
  terms: { path: "/terms", ...terms } as LegalDoc,
  notice: { path: "/notice-of-privacy-practices", ...notice } as LegalDoc,
};

export const isPublished = (doc: LegalDoc) => doc.blocks.length > 0;
