import type { MetadataRoute } from "next";
import { DESCRIPTION } from "@/lib/site";
import es from "@/messages/es.json";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: es["app.name"],
    short_name: es["app.name"],
    description: DESCRIPTION,
    lang: "es",
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#1b3a9e",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
