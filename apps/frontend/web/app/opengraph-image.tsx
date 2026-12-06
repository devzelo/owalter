import { ImageResponse } from "next/og";
import { PRACTICE } from "@/lib/data/site";
import { getPractice } from "@/lib/content/practice";
import { BRAND } from "@owalter/contracts";

export const dynamic = "force-static";
export const alt = `${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}: concierge in-home physical therapy`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The share card for every page without its own image (plan §5.5): the homepage hero, as a card. */
export default async function OpengraphImage() {
  const practice = await getPractice();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "radial-gradient(circle at 85% 15%, #1d3f7a 0%, #08132a 55%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 30, fontWeight: 700 }}>
          <div style={{ width: 18, height: 18, borderRadius: 9, background: "#e8511f" }} />
          {BRAND}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 84, lineHeight: 1.04, letterSpacing: -3 }}>
            <span style={{ fontWeight: 300 }}>Healing starts&nbsp;</span>
            <span style={{ fontWeight: 800 }}>from&nbsp;</span>
            <span style={{ fontWeight: 800, color: "#f06a3a" }}>within.</span>
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 32, color: "#c9d6ee" }}>
            {`${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} · ${practice.area.short}`}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#c9d6ee" }}>{practice.phone}</div>
      </div>
    ),
    size,
  );
}
