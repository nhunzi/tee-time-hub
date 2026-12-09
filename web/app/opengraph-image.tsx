// The preview card shown when a link is shared in a text, Slack or Reddit.
import { ImageResponse } from "next/og";

export const alt = "518 Tee Times: where to play golf in the Capital Region";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#10302a", color: "#f3eddc", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, borderBottom: "4px solid #b8913f", paddingBottom: 22 }}><div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 84, height: 84, borderRadius: 42, border: "3px solid #b8913f", color: "#d8b866", fontSize: 30, fontWeight: 700 }}>518</div><div style={{ fontSize: 44, fontWeight: 700 }}>Tee Times</div></div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>Where should we play?</div>
          <div style={{ fontSize: 36, color: "#cfc6ad", marginTop: 20 }}>Every public course in the Capital Region: price, drive and weather, then book.</div>
        </div>
        <div style={{ display: "flex", gap: 24, fontSize: 28 }}>
          <div style={{ background: "#b8913f", color: "#10302a", padding: "10px 22px" }}>Albany · Schenectady · Saratoga · Troy</div>
        </div>
      </div>
    ),
    size
  );
}
