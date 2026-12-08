// The preview card shown when a link is shared in a text, Slack or Reddit.
import { ImageResponse } from "next/og";

export const alt = "Tee Time Hub: where to play golf in the Capital Region today";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f4f1e8", color: "#1d231f", padding: 72 }}>
        <div style={{ fontSize: 28, letterSpacing: 6, fontWeight: 700, borderBottom: "4px solid #1d231f", paddingBottom: 18 }}>TEE TIME HUB</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>Where should we play?</div>
          <div style={{ fontSize: 36, color: "#646b63", marginTop: 20 }}>Every public course in the Capital Region: price, drive and weather, then book.</div>
        </div>
        <div style={{ display: "flex", gap: 24, fontSize: 28 }}>
          <div style={{ background: "#2c5a3c", color: "#f4f1e8", padding: "10px 22px" }}>Albany · Schenectady · Saratoga · Troy</div>
        </div>
      </div>
    ),
    size
  );
}
