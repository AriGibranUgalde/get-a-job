"use client";

import { useEffect, useRef, useState } from "react";
import { Bar } from "@/components/Bar";
import { CvUpload } from "@/components/CvUpload";
import { useI18n } from "@/components/I18nProvider";
import { MachineNotice } from "@/components/MachineNotice";
import { ProfileForm } from "@/components/ProfileForm";
import { Results } from "@/components/Results";
import { analyzeCv, searchJobs, type ProfileError, type SearchError } from "@/lib/client/api";
import { browserCountry, draftFromProfile, emptyDraft, searchRequest } from "@/lib/client/profile";
import type { MessageKey } from "@/lib/i18n";
import type { SearchResponse } from "@/lib/types";

const STEPS = ["cv", "profile", "results"] as const;
type Step = (typeof STEPS)[number];

export default function Home() {
  const { locale, t } = useI18n();
  const [step, setStep] = useState<Step>("cv");
  const [draft, setDraft] = useState(emptyDraft);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    setDraft((current) => ({ ...current, country: browserCountry(navigator.languages) }));
  }, []);

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const go = (next: Step, error: MessageKey | null = null) => {
    moved.current = true;
    setProblem(error);
    setStep(next);
  };

  const analyze = async (file: File) => {
    setBusy(true);
    const result = await analyzeCv(file);
    setBusy(false);
    if ("error" in result) return go("profile", `error.${result.error satisfies ProfileError}`);
    setDraft((current) => draftFromProfile(current, result.profile));
    go("profile");
  };

  const search = async () => {
    setBusy(true);
    setProblem(null);
    const result = await searchJobs(searchRequest(draft, locale));
    setBusy(false);
    if ("error" in result) return setProblem(`searchError.${result.error satisfies SearchError}`);
    setResponse(result.response);
    go("results");
  };

  const reachable: Record<Step, boolean> = { cv: true, profile: true, results: response !== null };
  const title =
    step === "cv"
      ? t("cv.title")
      : step === "profile"
        ? t("profile.title")
        : response?.jobs.length
          ? t("results.title", { n: response.jobs.length })
          : t("results.emptyTitle");

  return (
    <main>
      <header className="top">
        <Bar />
        <nav aria-label={t("steps.label")}>
          <ol className="steps">
            {STEPS.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  aria-current={name === step ? "step" : undefined}
                  disabled={busy || !reachable[name]}
                  onClick={() => go(name)}
                >
                  <strong>{t(`steps.${name}`)}</strong>
                  <span>{t(`steps.${name}Hint`)}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>
      <div className={`view view-${step}`}>
        <div className="intro">
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          {step === "cv" && <p className="lead">{t("app.description")}</p>}
          {step === "profile" && <p className="lead">{t("profile.intro")}</p>}
          {step === "results" && (
            <button className="button quiet" type="button" onClick={() => go("profile")}>{t("results.edit")}</button>
          )}
        </div>
        <div className="content stack">
          {problem && <p className="notice" data-testid="notice" role="alert">{t(problem)}</p>}
          {step === "cv" && <CvUpload busy={busy} onAnalyze={analyze} onManual={() => go("profile")} />}
          {step === "profile" && <ProfileForm draft={draft} busy={busy} onChange={setDraft} onSearch={search} />}
          {step === "results" && response && <Results response={response} />}
        </div>
      </div>
      <footer className="site-foot">
        <a href="/privacidad" target="_blank" title={t("job.newTab")}>{t("privacy.link")}</a>
        <MachineNotice />
      </footer>
    </main>
  );
}
