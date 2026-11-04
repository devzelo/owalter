/**
 * Structured data for search engines. `<` is escaped so text from migrated
 * content can never close the script tag early.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\u003c") }}
    />
  );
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
