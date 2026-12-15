"use client";

import { useState, type FormEvent } from "react";
import { CvPreview } from "@/components/CvPreview";
import { Icon } from "@/components/Icon";
import { useI18n } from "@/components/I18nProvider";
import { PrivacyLink } from "@/components/PrivacyLink";
import { validateCvFile } from "@/lib/cv/pdf";

type Props = {
  busy: boolean;
  file: File | null;
  consent: boolean;
  onFile: (file: File | null) => void;
  onConsent: (consent: boolean) => void;
  onAnalyze: (file: File) => void;
  onManual: () => void;
};

export function CvUpload({ busy, file, consent, onFile, onConsent, onAnalyze, onManual }: Props) {
  const { t } = useI18n();
  const [over, setOver] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (file && consent) onAnalyze(file);
  };

  return (
    <form className="stack" onSubmit={submit} aria-busy={busy}>
      <div className="drop" data-over={over || undefined}>
        <span className="drop-icon">
          <Icon name="upload" />
        </span>
        <input
          id="cv"
          data-testid="cv-input"
          type="file"
          accept="application/pdf"
          required={!file}
          disabled={busy}
          aria-describedby="cv-limits"
          onChange={(event) => onFile(event.target.files?.[0] ?? null)}
          onDragEnter={() => setOver(true)}
          onDragLeave={() => setOver(false)}
          onDrop={() => setOver(false)}
        />
        <label htmlFor="cv">{t("cv.file")}</label>
        {file && !validateCvFile(file) && <CvPreview key={`${file.name}:${file.size}:${file.lastModified}`} file={file} />}
        {file ? <p className="filename" dir="auto" aria-live="polite">{file.name}</p> : <p className="hint">{t("cv.drop")}</p>}
        <span className="pick" aria-hidden="true">{t(file ? "cv.change" : "cv.choose")}</span>
        <p id="cv-limits" className="hint">{t("cv.limits")}</p>
      </div>
      <div className="disclosure">
        <p>{t("cv.intro")}</p>
        <p id="cv-notice">{t("cv.notice")}</p>
        <PrivacyLink className="button quiet small" disabled={busy}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3 4.500 6v5.500c0 4.600 3.100 8.100 7.500 9.500 4.400-1.400 7.500-4.900 7.500-9.500V6z" />
            <path d="m8.800 12 2.200 2.200 4.200-4.400" />
          </svg>
          {t("cv.privacy")}
        </PrivacyLink>
      </div>
      <div className="step-foot">
        <label className="check consent">
          <input
            data-testid="consent"
            type="checkbox"
            required
            checked={consent}
            disabled={busy}
            aria-describedby="cv-notice"
            onChange={(event) => onConsent(event.target.checked)}
          />
          <span>{t("cv.consent")}</span>
        </label>
        <div className="actions paired">
          <button className="button" data-testid="analyze" disabled={busy}>
            <Icon name="sparkles" />
            {t("cv.submit")}
          </button>
          <button className="button quiet" data-testid="manual" type="button" disabled={busy} onClick={onManual}>
            <Icon name="pencil" />
            {t("cv.manual")}
          </button>
        </div>
      </div>
    </form>
  );
}
