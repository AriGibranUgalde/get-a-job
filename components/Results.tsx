"use client";

import { useI18n } from "@/components/I18nProvider";
import { JobCard } from "@/components/JobCard";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { SearchResponse } from "@/lib/types";

export function Results({ response }: { response: SearchResponse }) {
  const { t } = useI18n();
  const { jobs, warnings } = response;
  const links = response.links.filter((link) => isWebUrl(link.url));

  return (
    <div className="results">
      <div className="stack">
        {warnings.map((warning) => (
          <p key={`${warning.code}:${warning.detail}`} className="notice" data-testid="notice" role="status">
            {warning.code === "source_failed"
              ? t("results.sourceFailed", { source: warning.detail })
              : t("results.aiUnavailable")}
          </p>
        ))}
        {jobs.length === 0 ? (
          <div className="panel empty">
            <span className="blank" aria-hidden="true" />
            <p>{t("results.empty")}</p>
          </div>
        ) : (
          <ul className="jobs">
            {jobs.map((job) => (
              <li key={job.id}>
                <JobCard job={job} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {links.length > 0 && (
        <nav className="elsewhere" data-testid="external-links" aria-labelledby="elsewhere">
          <h2 id="elsewhere">{t("results.links")}</h2>
          <ul>
            {links.map((link) => (
              <li key={link.name}>
                <a className="button quiet" href={link.url} target="_blank" rel="noopener noreferrer" title={t("job.newTab")}>
                  {link.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
