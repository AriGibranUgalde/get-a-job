import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function Icon() {
  const svg = await readFile(join(process.cwd(), "app/icon.svg"), "base64");
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#1b3a9e" }}>
        <img src={`data:image/svg+xml;base64,${svg}`} width={size.width} height={size.height} alt="" />
      </div>
    ),
    size,
  );
}
