"use client";

import { useState, type FormEvent } from "react";
import { useI18n } from "@/components/I18nProvider";

type Props = { busy: boolean; onAnalyze: (file: File) => void; onManual: () => void };

export function CvUpload({ busy, onAnalyze, onManual }: Props) {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (file && consent) onAnalyze(file);
  };

  return (
    <form className="stack" onSubmit={submit} aria-busy={busy}>
      <p className="lead">{t("cv.intro")}</p>
      <div className="field">
        <label htmlFor="cv">{t("cv.file")}</label>
        <input
          id="cv"
          className="sheet"
          type="file"
          accept="application/pdf"
          required
          disabled={busy}
          aria-describedby="cv-limits"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <p id="cv-limits" className="hint">{t("cv.limits")}</p>
      </div>
      <p id="cv-notice">{t("cv.notice")}</p>
      <label className="check">
        <input
          type="checkbox"
          required
          checked={consent}
          disabled={busy}
          aria-describedby="cv-notice"
          onChange={(event) => setConsent(event.target.checked)}
        />
        <span>{t("cv.consent")}</span>
      </label>
      <div className="actions">
        <button className="button" disabled={busy}>{t("cv.submit")}</button>
        <button className="button quiet" type="button" disabled={busy} onClick={onManual}>{t("cv.manual")}</button>
      </div>
      <p role="status" className="status">{busy ? t("cv.reading") : ""}</p>
    </form>
  );
}
