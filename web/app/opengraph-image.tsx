// The preview card shown when a link is shared in a text, Slack or Reddit.
import { ImageResponse } from "next/og";

export const alt = "518 Tee Times: where to play golf in the Capital Region";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f6f8f4", color: "#13261a", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, borderBottom: "2px solid #dfe6dc", paddingBottom: 22 }}><div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 84, height: 84, borderRadius: 42, background: "#1f7a3e", color: "#ffffff", fontSize: 30, fontWeight: 700 }}>518</div><div style={{ fontSize: 44, fontWeight: 700 }}>Tee Times</div></div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>Where should we play?</div>
          <div style={{ fontSize: 36, color: "#56645a", marginTop: 20 }}>Every public course in the Capital Region: compared on price, tee times and weather.</div>
        </div>
        <div style={{ display: "flex", gap: 24, fontSize: 28 }}>
          <div style={{ background: "#1f7a3e", color: "#ffffff", padding: "10px 22px", borderRadius: 12 }}>Albany · Schenectady · Saratoga · Troy</div>
        </div>
      </div>
    ),
    size
  );
}
