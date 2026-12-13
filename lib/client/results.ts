import type { MessageKey } from "@/lib/i18n";
import type { RankedJob, Warning } from "@/lib/types";

export const SCORED_LIMIT = 12;
export const PAGE_SIZE = 20;
export const MAX_RESULTS = 60;

export const resultsTitle = (count: number) =>
  count === 0 ? "results.emptyTitle" : count >= MAX_RESULTS ? "results.titleCapped" : "results.title";

export const groupJobs = (jobs: RankedJob[]) => ({
  rated: jobs.filter((job) => job.score !== null),
  unrated: jobs.filter((job) => job.score === null),
});

export function preview(text: string, max = 80): string | null {
  if (text.length <= max) return null;
  const head = text.slice(0, max + 1);
  const cut = Math.max(...[",", ";", "|", "/"].map((separator) => head.lastIndexOf(separator)));
  return `${text.slice(0, cut > 0 ? cut : max).trim()}…`;
}

const NOTICES = {
  source_failed: "results.sourceFailed",
  source_partial: "results.sourcePartial",
  ai_unavailable: "results.aiUnavailable",
} as const;

export const noticeKey = ({ code, detail }: Warning): MessageKey =>
  code === "ai_unavailable" && detail === "daily" ? "results.aiDaily" : NOTICES[code];
