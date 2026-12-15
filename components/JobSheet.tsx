"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/components/I18nProvider";
import { Icon } from "@/components/Icon";
import { JobFacts } from "@/components/JobFacts";
import { JobMatch } from "@/components/JobMatch";
import { Marked } from "@/components/Marked";
import { paragraphs } from "@/lib/client/match";
import { isWebUrl } from "@/lib/jobs/normalize";
import type { RankedJob } from "@/lib/types";

export function JobSheet({ job, skills, onClose }: { job: RankedJob; skills: string[]; onClose: () => void }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>(".sheet-title")?.focus();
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
        <h2 id={title} className="sheet-title" tabIndex={-1} dir="auto">
          {job.title || t("job.unknown")}
        </h2>
        {job.company && (
          <p className="company" dir="auto">
            {job.company}
          </p>
        )}
        <div className="detail-grid">
          <div className="detail-side">
            <JobFacts job={job} />
            {job.score !== null && <JobMatch job={job} open />}
          </div>
          <div className="description" dir="auto">
            {paragraphs(job.description).map((part, index) => (
              <p key={index}>
                <Marked text={part} skills={skills} />
              </p>
            ))}
          </div>
        </div>
        {isWebUrl(job.url) && (
          <div className="sheet-actions">
            <a className="button" href={job.url} target="_blank" rel="noopener noreferrer" title={t("job.newTab")}>
              {t("job.apply")}
              <Icon name="external" />
            </a>
          </div>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
