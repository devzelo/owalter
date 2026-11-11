import type { ArticleBlock } from "@owalter/contracts";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";

/*
 * The plain-text-with-marks form the admin portal writes rich text in (blog
 * articles, show notes): contracts' articleTextToBlocks / articleBlocksToText.
 */

/** Roughly how the site will show it: the website's own styles decide the rest. */
export function BlocksPreview({ blocks }: { blocks: ArticleBlock[] }) {
  if (blocks.length === 0) return <p className="text-sm text-ink-500">Nothing written yet.</p>;
  const text = (t: string) => t.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  return (
    <div className="max-w-[42rem] space-y-4 text-[0.9375rem] leading-relaxed text-ink-700">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h2":
            return <h2 key={i} className="pt-2 font-display text-xl font-bold text-ink-900">{text(b.text)}</h2>;
          case "h3":
            return <h3 key={i} className="font-display text-lg font-bold text-ink-900">{text(b.text)}</h3>;
          case "quote":
            return <blockquote key={i} className="border-l-4 border-accent pl-4 italic">{text(b.text)}</blockquote>;
          case "ul":
            return <ul key={i} className="list-disc space-y-1 pl-6">{b.items.map((item, j) => <li key={j}>{text(item)}</li>)}</ul>;
          case "ol":
            return <ol key={i} className="list-decimal space-y-1 pl-6">{b.items.map((item, j) => <li key={j}>{text(item)}</li>)}</ol>;
          case "img":
            return <p key={i} className="rounded-xl bg-ink-50 px-4 py-6 text-center text-xs text-ink-500">Image: {b.alt || b.src}</p>;
          case "video":
            return <p key={i} className="rounded-xl bg-ink-50 px-4 py-6 text-center text-xs text-ink-500">YouTube video {b.id}{b.title ? `: ${b.title}` : ""}</p>;
          default:
            return <p key={i}>{text(b.text)}</p>;
        }
      })}
    </div>
  );
}

/** The marks the text form understands. */
export function FormatGuide() {
  return (
    <Card>
      <CardHeader title="How to format" />
      <CardBody>
        <dl className="space-y-2 text-xs text-ink-600">
          {[
            ["A blank line", "starts a new paragraph"],
            ["## Heading", "a section heading"],
            ["### Subheading", "a smaller heading"],
            ["> Quote", "a highlighted quote"],
            ["- Item", "a bulleted list (one per line)"],
            ["1. Item", "a numbered list"],
            ["[words](https://…)", "a link"],
            ["![description](/images/…)", "an image"],
            ["https://youtu.be/…", "a video, on its own line"],
            ["\\3. Text", "a paragraph that starts like a list"],
          ].map(([mark, what]) => (
            <div key={mark} className="flex flex-wrap gap-x-2">
              <dt className="font-mono font-semibold text-ink-900">{mark}</dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}
