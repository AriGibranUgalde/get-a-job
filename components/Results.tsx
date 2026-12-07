"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { JobCard } from "@/components/JobCard";
import { groupJobs, PAGE_SIZE, SCORED_LIMIT } from "@/lib/client/results";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { RankedJob, SearchResponse } from "@/lib/types";

export function Results({ response, busy }: { response: SearchResponse; busy: boolean }) {
  const { t } = useI18n();
  const { jobs, warnings } = response;
  const links = response.links.filter((link) => isWebUrl(link.url));
  const [limit, setLimit] = useState(PAGE_SIZE);
  const root = useRef<HTMLDivElement>(null);
  const revealed = useRef(0);
  const { rated, unrated } = groupJobs(jobs.slice(0, limit));
  const aiDown = warnings.some((warning) => warning.code === "ai_unavailable");
  const grouped = rated.length > 0 && jobs.some((job) => job.score === null);
  const note = aiDown ? t("match.unratedDown") : t("match.unrated", { n: SCORED_LIMIT });

  useEffect(() => {
    if (root.current && root.current.getBoundingClientRect().top < 0) root.current.scrollIntoView();
  }, []);

  useEffect(() => {
    if (!revealed.current) return;
    root.current?.querySelectorAll<HTMLElement>('[data-testid="job-card"]')[revealed.current]?.focus();
  }, [limit]);

  const more = () => {
    revealed.current = limit;
    setLimit(limit + PAGE_SIZE);
  };

  const list = (items: RankedJob[]) => (
    <ul className="jobs">
      {items.map((job) => (
        <li key={job.id}>
          <JobCard job={job} heading={grouped ? "h3" : "h2"} note={note} />
        </li>
      ))}
    </ul>
  );

  return (
    <div ref={root} className="results stack" aria-busy={busy}>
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
      ) : grouped ? (
        <>
          <section className="group-jobs" data-testid="rated">
            <h2>{t("results.rated")}</h2>
            {list(rated)}
          </section>
          {unrated.length > 0 && (
            <section className="group-jobs unrated" data-testid="unrated">
              <h2>{t("results.unrated")}</h2>
              <p className="hint">{t("results.unratedWhy", { n: SCORED_LIMIT })}</p>
              {list(unrated)}
            </section>
          )}
        </>
      ) : (
        list(jobs.slice(0, limit))
      )}
      {jobs.length > limit && (
        <button type="button" className="button quiet" data-testid="show-more" onClick={more}>
          {t("results.more", { n: jobs.length - limit })}
        </button>
      )}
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
