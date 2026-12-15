"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { Icon } from "@/components/Icon";
import { JobCard } from "@/components/JobCard";
import { resetTime } from "@/lib/client/reset";
import { sortJobs, type Order } from "@/lib/client/match";
import { groupJobs, noticeKey, PAGE_SIZE, SCORED_LIMIT } from "@/lib/client/results";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { RankedJob, SearchResponse } from "@/lib/types";

type Props = { response: SearchResponse; skills: string[]; busy: boolean };

export function Results({ response, skills, busy }: Props) {
  const { locale, t } = useI18n();
  const { jobs, warnings } = response;
  const links = response.links.filter((link) => isWebUrl(link.url));
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [order, setOrder] = useState<Order>("match");
  const root = useRef<HTMLDivElement>(null);
  const revealed = useRef(0);
  const shown = sortJobs(jobs, order).slice(0, limit);
  const { rated, unrated } = groupJobs(shown);
  const aiDown = warnings.some((warning) => warning.code === "ai_unavailable");
  const grouped = order === "match" && rated.length > 0 && jobs.some((job) => job.score === null);
  const note = grouped || aiDown ? "" : t("match.unrated", { n: SCORED_LIMIT });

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
          <JobCard job={job} heading={grouped ? "h3" : "h2"} note={note} skills={skills} />
        </li>
      ))}
    </ul>
  );

  return (
    <div ref={root} className="results stack" aria-busy={busy}>
      {warnings.map((warning) => (
        <p key={`${warning.code}:${warning.detail}`} className="notice" data-testid="notice" role="status">
          <Icon name={warning.code === "ai_unavailable" ? "sparkles" : "alert"} />
          {t(noticeKey(warning), { source: warning.detail, time: resetTime(locale) })}
        </p>
      ))}
      {jobs.length > 1 && (
        <label className="sorting">
          <span>
            <Icon name="sort" />
            {t("results.sort")}
          </span>
          <span className="select">
            <select data-testid="sort" value={order} onChange={(event) => setOrder(event.target.value as Order)}>
              <option value="match">{t("sort.match")}</option>
              <option value="date">{t("sort.date")}</option>
            </select>
          </span>
        </label>
      )}
      {jobs.length === 0 ? (
        <p className="empty">
          <Icon name="search" />
          {t("results.empty")}
        </p>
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
        list(shown)
      )}
      {jobs.length > limit && (
        <button type="button" className="button quiet" data-testid="show-more" onClick={more}>
          <Icon name="down" />
          {t("results.more", { n: jobs.length - limit })}
        </button>
      )}
      {links.length > 0 && (
        <nav className="elsewhere" data-testid="external-links" aria-labelledby="elsewhere">
          <h2 id="elsewhere">{t("results.links")}</h2>
          <ul>
            {links.map((link) => (
              <li key={link.name}>
                <a href={link.url} target="_blank" rel="noopener noreferrer" title={t("job.newTab")}>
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
