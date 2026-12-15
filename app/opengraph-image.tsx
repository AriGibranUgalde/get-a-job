import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SHARE_ALT, SHARE_SIZE } from "@/lib/site";
import es from "@/messages/es.json";

export const alt = SHARE_ALT;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const svg = await readFile(join(process.cwd(), "app/icon.svg"), "base64");
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: 80,
          background: "#ffffff",
          color: "#14213d",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 44 }}>
          <img src={`data:image/svg+xml;base64,${svg}`} width={88} height={88} alt="" />
          {es["app.name"]}
        </div>
        <div style={{ display: "flex", maxWidth: 960, fontSize: 88, lineHeight: 1.1, letterSpacing: -2 }}>
          {es["cv.title"]}
        </div>
        <div style={{ display: "flex" }}>
          <div style={{ display: "flex", padding: "12px 20px", background: "#1b3a9e", color: "#ffffff", fontSize: 36 }}>
            Gratis, para cualquier carrera, sobre todo en México
          </div>
        </div>
      </div>
    ),
    size,
  );
}
