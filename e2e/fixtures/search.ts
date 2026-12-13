import type { RankedJob, SearchResponse } from "@/lib/types";

const job = (id: string, title: string, url: string): RankedJob => ({
  id,
  source: "Example Board",
  title,
  company: "Example Labs",
  url,
  location: "Remote",
  countries: [],
  mode: "remote",
  minYears: 3,
  publishedAt: "2026-11-20T00:00:00.000Z",
  description: "Build and maintain internal services.",
  score: 80,
  reason: "Your TypeScript experience matches the role.",
  missing: ["Kubernetes"],
  overYears: false,
});

const links = [
  { name: "LinkedIn", url: "https://www.linkedin.com/jobs/search/?keywords=Backend" },
  { name: "Workana", url: "https://www.workana.com/jobs?query=Backend" },
];

export const found: SearchResponse = {
  jobs: [
    job("1", "Backend Developer", "https://example.com/jobs/1"),
    {
      ...job("2", `Platform Engineer ${"Infrastructure".repeat(6)}`, `https://example.com/jobs/${"a".repeat(120)}`),
      location: "Argentina, Bolivia, Chile, Colombia, Costa Rica, Ecuador, Guatemala, Mexico, Peru, Uruguay",
    },
  ],
  warnings: [],
  links,
};

export const empty: SearchResponse = { jobs: [], warnings: [], links };

export const hostile: SearchResponse = {
  jobs: [job("3", "Hostile listing", "javascript:alert(document.domain)")],
  warnings: [],
  links: [{ name: "Hostile site", url: " JavaScript:alert(1)" }, ...links],
};
