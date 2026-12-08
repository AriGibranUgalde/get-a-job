import type { Metadata } from "next";
import { CONTACT } from "@/lib/client/contact";
import es from "@/messages/es.json";

export const SITE_URL = new URL(process.env.SITE_URL || "https://get-a-job.giblabs.dev").origin;
export const TITLE = `${es["app.name"]} | Vacantes y empleos en México según tu CV`;
export const DESCRIPTION =
  "Busca empleo gratis con tu CV: vacantes para cualquier carrera, sobre todo en México, con enlace a la publicación original.";
export const SHARE_ALT = `${es["app.name"]}: vacantes y empleos según tu CV`;
export const SHARE_SIZE = { width: 1200, height: 630 };

const share = (title: string, description: string, url: string) => ({
  openGraph: {
    type: "website" as const,
    siteName: es["app.name"],
    locale: "es_MX",
    title,
    description,
    url,
  },
  twitter: { card: "summary_large_image" as const, title, description },
});

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: es["app.name"],
  authors: [{ name: CONTACT.name }],
  alternates: { canonical: "/" },
  ...share(TITLE, DESCRIPTION, "/"),
};

const privacyTitle = `${es["privacy.title"]} | ${es["app.name"]}`;
const privacy = share(privacyTitle, es["privacy.intro"], "/privacidad");
const image = (url: string) => [{ url, alt: SHARE_ALT, ...SHARE_SIZE }];

export const privacyMetadata: Metadata = {
  title: privacyTitle,
  description: es["privacy.intro"],
  alternates: { canonical: "/privacidad" },
  openGraph: { ...privacy.openGraph, images: image("/opengraph-image") },
  twitter: { ...privacy.twitter, images: image("/twitter-image") },
};

export const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: es["app.name"],
  url: `${SITE_URL}/`,
  description: DESCRIPTION,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  inLanguage: "es",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: 0, priceCurrency: "MXN" },
  author: { "@type": "Person", name: CONTACT.name },
};
