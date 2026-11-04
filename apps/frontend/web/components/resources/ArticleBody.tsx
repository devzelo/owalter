import type { ReactNode } from "react";
import type { Block } from "@/lib/data/blog";
import { YouTubeEmbed } from "./YouTubeEmbed";

const LINK = /\[([^\]]+)\]\(((?:https?:\/\/|\/|mailto:|tel:)[^)\s]+)\)/g;
const OWN_SITE = /^https?:\/\/(www\.)?orlandowalters\.com/i;

/**
 * Text with [label](url) links. Only those links are markup; everything else
 * is plain text, so migrated content can't inject HTML.
 */
export function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    // Links into the old site become links within this one (the redirects map them).
    const href = m[2]!.replace(OWN_SITE, "") || "/";
    const external = /^https?:/.test(href);
    parts.push(
      <a
        key={m.index}
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="font-semibold text-blue-600 underline decoration-blue-200 underline-offset-[3px] transition-colors hover:decoration-blue-600"
      >
        {m[1]}
        {external && <span className="sr-only"> (opens in a new tab)</span>}
      </a>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** A migrated article or condition page, in the reading column's type scale. */
export function ArticleBody({ blocks }: { blocks: Block[] }) {
  // The opening paragraph reads a size larger, as a lead.
  const lead = blocks.findIndex((b) => b.type === "p");

  return (
    <div className="space-y-6">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "h2":
            return (
              <h2 key={i} className="pt-6 font-display text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-balance text-ink-900 first:pt-0 sm:text-[1.875rem]">
                <Inline text={block.text} />
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="pt-3 font-display text-[1.25rem] leading-snug font-bold text-ink-900">
                <Inline text={block.text} />
              </h3>
            );
          case "quote":
            return (
              <blockquote key={i} className="my-10 border-l-2 border-flame-500 pl-6 font-display text-[1.375rem] leading-snug font-light text-ink-900 sm:text-[1.5rem]">
                <Inline text={block.text} />
              </blockquote>
            );
          case "ul":
          case "ol": {
            const List = block.type;
            return (
              <List
                key={i}
                className={`space-y-2.5 pl-6 text-[1.0625rem] leading-[1.75] text-ink-700 marker:text-flame-500 ${block.type === "ul" ? "list-disc" : "list-decimal marker:font-bold"}`}
              >
                {block.items.map((item, j) => (
                  <li key={j} className="pl-1.5">
                    <Inline text={item} />
                  </li>
                ))}
              </List>
            );
          }
          case "img":
            return (
              <figure key={i} className="my-10">
                {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> */}
                <img src={block.src} alt={block.alt} loading="lazy" decoding="async" className="w-full rounded-[1.5rem] bg-cream-100 object-cover" />
              </figure>
            );
          case "video":
            return <YouTubeEmbed key={i} id={block.id} title={block.title} className="my-10" />;
          default:
            return (
              <p key={i} className={i === lead ? "text-[1.1875rem] leading-[1.75] text-ink-800" : "text-[1.0625rem] leading-[1.8] text-ink-700"}>
                <Inline text={block.text} />
              </p>
            );
        }
      })}
    </div>
  );
}
