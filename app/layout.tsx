import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { I18nProvider } from "@/components/I18nProvider";
import { direction, isBundled, requestedLanguage } from "@/lib/i18n";
import { jsonLd, siteMetadata } from "@/lib/site";
import "./globals.css";

const body = Atkinson_Hyperlegible_Next({ subsets: ["latin", "latin-ext"], variable: "--font-body" });
const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--font-display" });

export const metadata: Metadata = siteMetadata;

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1420" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const chosen = requestedLanguage((await headers()).get("accept-language"));
  const shown = isBundled(chosen) ? chosen : "en";

  return (
    <html lang={shown} dir={direction(shown)} className={`${body.variable} ${display.variable}`}>
      <body>
        <I18nProvider initial={chosen}>{children}</I18nProvider>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      </body>
    </html>
  );
}
