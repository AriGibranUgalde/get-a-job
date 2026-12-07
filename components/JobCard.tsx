"use client";

import { useI18n } from "@/components/I18nProvider";
import type { MessageKey } from "@/lib/i18n";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { RankedJob } from "@/lib/types";

export function JobCard({ job }: { job: RankedJob }) {
  const { locale, t } = useI18n();
  const unknown = t("job.unknown");
  const date = job.publishedAt ? new Date(job.publishedAt) : null;
  const facts: [MessageKey, string][] = [
    ["job.location", job.location || unknown],
    ["job.mode", job.mode ? t(`mode.${job.mode}`) : unknown],
    ["job.years", job.minYears === null ? unknown : new Intl.NumberFormat(locale).format(job.minYears)],
    ["job.date", date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date) : unknown],
    ["job.source", job.source],
  ];
  const estimated = job.score !== null || job.reason || job.missing.length > 0 || job.overYears;

  return (
    <article className="job" data-testid="job-card">
      <div className="listing">
        <h2>
          {isWebUrl(job.url) ? (
            <a href={job.url} target="_blank" rel="noopener noreferrer" title={t("job.newTab")} dir="auto">
              {job.title || unknown}
            </a>
          ) : (
            <span dir="auto">{job.title || unknown}</span>
          )}
        </h2>
        <p className="company" dir="auto">
          <span className="sr-only">{t("job.company")}: </span>
          {job.company || unknown}
        </p>
        <dl>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{t(label)}</dt>
              <dd dir="auto">
                {label === "job.source" && value === "Adzuna" ? (
                  <a
                    className="adzuna"
                    href={job.countries.includes("MX") ? "https://www.adzuna.com.mx" : "https://www.adzuna.com"}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t("job.newTab")}
                  >
                    Adzuna
                  </a>
                ) : value.length > 120 ? (
                  <details>
                    <summary>{value.slice(0, 80)}…</summary>
                    {value}
                  </details>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {estimated && (
        <aside className="match" aria-label={t("match.title")}>
          <p className="hint">{t("match.title")}</p>
          {job.score !== null && <p className="score">{t("match.score", { n: job.score })}</p>}
          {job.reason && <p dir="auto">{job.reason}</p>}
          {job.missing.length > 0 && <p>{t("match.missing", { list: job.missing.join(", ") })}</p>}
          {job.overYears && <p className="over">{t("match.overYears")}</p>}
        </aside>
      )}
    </article>
  );
}
