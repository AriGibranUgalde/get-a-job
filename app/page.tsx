"use client";

import { useEffect, useRef, useState } from "react";
import { Bar } from "@/components/Bar";
import { HomeContext } from "@/components/Brand";
import { CvUpload } from "@/components/CvUpload";
import { Filters } from "@/components/Filters";
import { useI18n } from "@/components/I18nProvider";
import { Loading } from "@/components/Loading";
import { MachineNotice } from "@/components/MachineNotice";
import { PrivacyLink } from "@/components/PrivacyLink";
import { ProfileForm } from "@/components/ProfileForm";
import { Results } from "@/components/Results";
import { Signature } from "@/components/Signature";
import { analyzeCv, searchJobs, type ProfileError, type SearchError } from "@/lib/client/api";
import { browserCountry, draftFromProfile, emptyDraft, searchRequest, type SearchRequest } from "@/lib/client/profile";
import { resultsTitle } from "@/lib/client/results";
import type { MessageKey } from "@/lib/i18n";
import type { SearchResponse } from "@/lib/types";

const STEPS = ["cv", "profile", "results"] as const;
type Step = (typeof STEPS)[number];

export default function Home() {
  const { locale, t } = useI18n();
  const [step, setStep] = useState<Step>("cv");
  const [draft, setDraft] = useState(emptyDraft);
  const [found, setFound] = useState<{ response: SearchResponse; request: SearchRequest; id: number } | null>(null);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [pending, setPending] = useState<MessageKey | null>(null);
  const busy = pending !== null;
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    setDraft((current) => ({ ...current, country: browserCountry(navigator.languages) }));
  }, []);

  useEffect(() => {
    if (busy) return;
    opener.current?.focus({ preventScroll: true });
    opener.current = null;
  }, [busy]);

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const go = (next: Step, error: MessageKey | null = null) => {
    moved.current = true;
    setProblem(error);
    setStep(next);
  };

  const home = () => {
    if (busy) return;
    go("cv");
    window.scrollTo(0, 0);
  };

  const during = async <T,>(message: MessageKey, work: Promise<T>) => {
    opener.current = document.activeElement as HTMLElement | null;
    setPending(message);
    try {
      return await work;
    } finally {
      setPending(null);
    }
  };

  const analyze = async (file: File) => {
    const result = await during("cv.reading", analyzeCv(file));
    if ("error" in result) return go("profile", `error.${result.error satisfies ProfileError}`);
    setDraft((current) => draftFromProfile(current, result.profile));
    go("profile");
  };

  const search = async (request: SearchRequest, fresh = false) => {
    setProblem(null);
    const result = await during("profile.searching", searchJobs(request, fresh));
    if ("error" in result) return setProblem(`searchError.${result.error satisfies SearchError}`);
    setFound((previous) => ({ response: result.response, request, id: (previous?.id ?? 0) + 1 }));
    go("results");
  };

  const searchDraft = () => search(searchRequest(draft, locale));

  const reachable: Record<Step, boolean> = { cv: true, profile: true, results: found !== null };
  const count = found?.response.jobs.length ?? 0;
  const title =
    step === "cv" ? t("cv.title") : step === "profile" ? t("profile.title") : t(resultsTitle(count), { n: count });

  return (
    <HomeContext value={home}>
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
                    {t(`steps.${name}`)}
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
            {step === "results" && found && (
              <div className="actions">
                <button className="button quiet" type="button" data-testid="refresh" disabled={busy} onClick={() => search(found.request, true)}>
                  {t("results.refresh")}
                </button>
                <button className="text-button" type="button" disabled={busy} onClick={() => go("profile")}>{t("results.editProfile")}</button>
              </div>
            )}
          </div>
          <div className="content stack">
            {problem && step !== "results" && <p className="notice" data-testid="notice" role="alert">{t(problem)}</p>}
            {step === "cv" && <CvUpload busy={busy} onAnalyze={analyze} onManual={() => go("profile")} />}
            {step === "profile" && <ProfileForm draft={draft} busy={busy} onChange={setDraft} onSearch={searchDraft} />}
            {step === "results" && found && (
              <div className="search-layout">
                <Filters
                  draft={draft}
                  applied={found.request}
                  busy={busy}
                  problem={problem}
                  announcement={!busy && !problem && found.id > 1 ? title : ""}
                  onChange={setDraft}
                  onApply={searchDraft}
                />
                <Results key={found.id} response={found.response} busy={busy} />
              </div>
            )}
          </div>
        </div>
        {step === "cv" && (
          <section className="about" aria-labelledby="about-title">
            <h2 id="about-title">{t("about.title")}</h2>
            <p>{t("about.what")}</p>
            <p>{t("about.how")}</p>
          </section>
        )}
        <footer className="site-foot">
          <PrivacyLink testId="privacy-link">{t("privacy.link")}</PrivacyLink>
          <MachineNotice link={<PrivacyLink original>{t("privacy.original")}</PrivacyLink>} />
          <Signature />
        </footer>
      </main>
      <Loading label={pending ? t(pending) : ""} />
    </HomeContext>
  );
}
