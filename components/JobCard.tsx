"use client";

import { useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { Icon } from "@/components/Icon";
import { JobFacts } from "@/components/JobFacts";
import { JobMatch } from "@/components/JobMatch";
import { JobSheet } from "@/components/JobSheet";
import { Marked } from "@/components/Marked";
import { matchedSkills, snippet } from "@/lib/client/match";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { RankedJob } from "@/lib/types";

type Props = { job: RankedJob; heading: "h2" | "h3"; note: string; skills: string[] };

export function JobCard({ job, heading: Heading, note, skills }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const unknown = t("job.unknown");
  const rated = job.score !== null;
  const matches = matchedSkills(job, skills);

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
        <JobFacts job={job} />
        {job.description && (
          <p className="snippet" dir="auto">
            <Marked text={snippet(job.description)} skills={skills} />
          </p>
        )}
        {matches.length > 0 && (
          <p className="matches" data-testid="matches">
            <Icon name="matched" />
            {t("job.matches", { list: matches.join(", ") })}
          </p>
        )}
        {!rated && (
          <>
            {job.overYears && <p className="over">{t("match.overYears")}</p>}
            {note && <p className="hint" data-testid="unscored">{note}</p>}
          </>
        )}
        {job.description && (
          <button type="button" className="button quiet small read" data-testid="read-job" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <Icon name="eye" />
            {t("job.read")}
          </button>
        )}
      </div>
      {rated && <JobMatch job={job} />}
      {open && <JobSheet job={job} skills={skills} onClose={() => setOpen(false)} />}
    </article>
  );
}
