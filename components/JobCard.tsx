"use client";

import { useI18n } from "@/components/I18nProvider";
import { preview } from "@/lib/client/results";
import type { MessageKey } from "@/lib/i18n";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { RankedJob } from "@/lib/types";

type Props = { job: RankedJob; heading: "h2" | "h3"; note: string };

export function JobCard({ job, heading: Heading, note }: Props) {
  const { locale, t } = useI18n();
  const unknown = t("job.unknown");
  const date = job.publishedAt ? new Date(job.publishedAt) : null;
  const facts: [MessageKey, string][] = [
    ["job.location", job.location],
    ["job.mode", job.mode ? t(`mode.${job.mode}`) : ""],
    ["job.years", job.minYears === null ? "" : new Intl.NumberFormat(locale).format(job.minYears)],
    ["job.date", date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date) : ""],
    ["job.source", job.via ? t("job.via", { source: job.source, via: job.via }) : job.source],
  ];
  const rated = job.score !== null;
  const over = job.overYears && <p className="over">{t("match.overYears")}</p>;

  return (
    <article className="job" data-testid="job-card" tabIndex={-1}>
      <div className="listing">
        <Heading>
          {isWebUrl(job.url) ? (
            <a href={job.url} target="_blank" rel="noopener noreferrer" title={t("job.newTab")} dir="auto">
              {job.title || unknown}
            </a>
          ) : (
            <span dir="auto">{job.title || unknown}</span>
          )}
        </Heading>
        {job.company && (
          <p className="company" dir="auto">
            <span className="sr-only">{t("job.company")}: </span>
            {job.company}
          </p>
        )}
        <dl>
          {facts.filter(([, value]) => value).map(([label, value]) => {
            const short = preview(value);
            return (
              <div key={label} className={short ? "wide" : undefined}>
                <dt className={label === "job.location" || label === "job.mode" ? "sr-only" : undefined}>{t(label)}</dt>
                <dd dir="auto">
                  {short ? (
                    <details>
                      <summary>{short}</summary>
                      {value}
                    </details>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        {!rated && (
          <>
            {over}
            {note && <p className="hint" data-testid="unscored">{note}</p>}
          </>
        )}
      </div>
      {rated && (
        <aside className="match" aria-label={t("match.title")}>
          <p className="verdict">
            <span className="hint">{t("match.title")}</span>
            <strong className="score">{t("match.score", { n: job.score! })}</strong>
          </p>
          {over}
          {(job.reason || job.missing.length > 0) && (
            <details className="why">
              <summary>{t("match.details")}</summary>
              {job.reason && <p dir="auto">{job.reason}</p>}
              {job.missing.length > 0 && <p>{t("match.missing", { list: job.missing.join(", ") })}</p>}
            </details>
          )}
        </aside>
      )}
    </article>
  );
}
