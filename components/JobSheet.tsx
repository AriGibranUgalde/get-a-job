"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/components/I18nProvider";
import { Icon } from "@/components/Icon";
import { JobFacts } from "@/components/JobFacts";
import { JobMatch } from "@/components/JobMatch";
import { Marked } from "@/components/Marked";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { RankedJob } from "@/lib/types";

export function JobSheet({ job, skills, onClose }: { job: RankedJob; skills: string[]; onClose: () => void }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return createPortal(
    <dialog
      ref={dialog}
      className="sheet drawer"
      data-testid="job-sheet"
      aria-labelledby={title}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
    >
      <div className="sheet-body">
        <div className="grab" aria-hidden="true" />
        <div className="sheet-close">
          <button
            type="button"
            className="icon-button"
            data-testid="job-close"
            aria-label={t("privacy.close")}
            title={t("privacy.close")}
            onClick={() => dialog.current?.close()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <h2 id={title} className="sheet-title" dir="auto">
          {job.title || t("job.unknown")}
        </h2>
        {job.company && (
          <p className="company" dir="auto">
            {job.company}
          </p>
        )}
        <JobFacts job={job} />
        {job.score !== null && <JobMatch job={job} open />}
        <p className="description" dir="auto">
          <Marked text={job.description} skills={skills} />
        </p>
        {isWebUrl(job.url) && (
          <a className="button" href={job.url} target="_blank" rel="noopener noreferrer" title={t("job.newTab")}>
            {t("job.apply")}
            <Icon name="external" />
          </a>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
