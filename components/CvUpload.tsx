"use client";

import { useState, type FormEvent } from "react";
import { useI18n } from "@/components/I18nProvider";
import { Loading } from "@/components/Loading";

type Props = { busy: boolean; onAnalyze: (file: File) => void; onManual: () => void };

export function CvUpload({ busy, onAnalyze, onManual }: Props) {
  const { locale, t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [over, setOver] = useState(false);
  const sentences = Array.from(new Intl.Segmenter(locale, { granularity: "sentence" }).segment(t("cv.notice")), (part) => part.segment);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (file && consent) onAnalyze(file);
  };

  return (
    <form className="panel upload" onSubmit={submit} aria-busy={busy}>
      <div className="desk">
        <div className="drop" data-over={over || undefined} data-filled={file ? true : undefined}>
          <input
            id="cv"
            data-testid="cv-input"
            type="file"
            accept="application/pdf"
            required
            disabled={busy}
            aria-describedby="cv-limits"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            onDragEnter={() => setOver(true)}
            onDragLeave={() => setOver(false)}
            onDrop={() => setOver(false)}
          />
          <label htmlFor="cv">{t("cv.file")}</label>
          {file ? <p className="filename" dir="auto" aria-live="polite">{file.name}</p> : <p className="hint">{t("cv.drop")}</p>}
          <span className="pick" aria-hidden="true">{t(file ? "cv.change" : "cv.choose")}</span>
          <p id="cv-limits" className="hint">{t("cv.limits")}</p>
        </div>
      </div>
      <div className="body stack">
        <section className="privacy" aria-labelledby="privacy">
          <h2 id="privacy">{t("cv.privacy")}</h2>
          <ul>
            <li>{t("cv.intro")}</li>
          </ul>
          <ul id="cv-notice">
            {sentences.map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
        </section>
        <label className="check consent">
          <input
            data-testid="consent"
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
          <button className="button" data-testid="analyze" disabled={busy}>{t("cv.submit")}</button>
          <button className="button quiet" data-testid="manual" type="button" disabled={busy} onClick={onManual}>{t("cv.manual")}</button>
        </div>
        <Loading label={busy ? t("cv.reading") : ""} />
      </div>
    </form>
  );
}
