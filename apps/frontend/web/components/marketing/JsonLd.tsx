/**
 * JSON for inside a `<script>`: every `<` becomes the six characters `\u003c`
 * (still `<` to a JSON parser), so CMS text such as `</script>` can never
 * close the tag early. U+2028 and U+2029 are escaped too, for old parsers.
 */
export function scriptSafeJson(data: unknown) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Structured data for search engines; its text comes from the CMS, so it's escaped. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptSafeJson(data) }} />;
}

/** Home, then the page's own trail. The last step needs no URL. */
export function breadcrumbLd(items: { name: string; path?: string }[], base: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      ...(it.path ? { item: `${base}${it.path}` } : {}),
    })),
  };
}
