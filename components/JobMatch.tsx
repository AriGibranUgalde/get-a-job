"use client";

import { useI18n } from "@/components/I18nProvider";
import { Icon } from "@/components/Icon";
import type { RankedJob } from "@/lib/types";

export function JobMatch({ job, open = false }: { job: RankedJob; open?: boolean }) {
  const { t } = useI18n();
  const reason = job.reason && <p dir="auto">{job.reason}</p>;

  return (
    <div className="match" role="group" aria-label={t("match.title")}>
      <p className="verdict">
        <span className="hint">
          <Icon name="sparkles" />
          {t("match.title")}
        </span>
        <strong className="score">{t("match.score", { n: job.score! })}</strong>
      </p>
      {job.overYears && (
        <p className="over">
          <Icon name="alert" />
          {t("match.overYears")}
        </p>
      )}
      {job.missing.length > 0 && (
        <p dir="auto">
          <Icon name="missing" />
          {t("match.missing", { list: job.missing.join(", ") })}
        </p>
      )}
      {reason &&
        (open ? (
          reason
        ) : (
          <details className="why">
            <summary>{t("match.details")}</summary>
            {reason}
          </details>
        ))}
    </div>
  );
}
