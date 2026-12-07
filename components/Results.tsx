"use client";

import { useI18n } from "@/components/I18nProvider";
import { JobCard } from "@/components/JobCard";
import type { SearchResponse } from "@/lib/types";

export function Results({ response, onEdit }: { response: SearchResponse; onEdit: () => void }) {
  const { t } = useI18n();
  const { jobs, warnings, links } = response;

  return (
    <div className="stack">
      <div className="actions">
        <button className="button quiet" type="button" onClick={onEdit}>{t("results.edit")}</button>
      </div>
      {warnings.map((warning) => (
        <p key={`${warning.code}:${warning.detail}`} className="notice" role="status">
          {warning.code === "source_failed"
            ? t("results.sourceFailed", { source: warning.detail })
            : t("results.aiUnavailable")}
        </p>
      ))}
      {jobs.length === 0 ? (
        <p className="lead">{t("results.empty")}</p>
      ) : (
        <ul className="jobs">
          {jobs.map((job) => (
            <li key={job.id}>
              <JobCard job={job} />
            </li>
          ))}
        </ul>
      )}
      {links.length > 0 && (
        <nav className="elsewhere" aria-labelledby="elsewhere">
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
