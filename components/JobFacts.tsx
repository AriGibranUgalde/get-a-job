"use client";

import { useI18n } from "@/components/I18nProvider";
import { preview } from "@/lib/client/results";
import type { MessageKey } from "@/lib/i18n";
import type { RankedJob } from "@/lib/types";

export function JobFacts({ job }: { job: RankedJob }) {
  const { locale, t } = useI18n();
  const date = job.publishedAt ? new Date(job.publishedAt) : null;
  const facts: [MessageKey, string][] = [
    ["job.location", job.location],
    ["job.mode", job.mode ? t(`mode.${job.mode}`) : ""],
    ["job.years", job.minYears === null ? "" : new Intl.NumberFormat(locale).format(job.minYears)],
    ["job.date", date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date) : ""],
    ["job.source", job.via ? t("job.via", { source: job.source, via: job.via }) : job.source],
  ];

  return (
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
  );
}
