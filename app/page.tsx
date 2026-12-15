"use client";

import { useEffect, useRef, useState } from "react";
import { Bar } from "@/components/Bar";
import { HomeContext } from "@/components/Brand";
import { CvUpload } from "@/components/CvUpload";
import { Filters } from "@/components/Filters";
import { Icon, type IconName } from "@/components/Icon";
import { useI18n } from "@/components/I18nProvider";
import { Loading } from "@/components/Loading";
import { MachineNotice } from "@/components/MachineNotice";
import { PrivacyLink } from "@/components/PrivacyLink";
import { ProfileForm } from "@/components/ProfileForm";
import { Results } from "@/components/Results";
import { Signature } from "@/components/Signature";
import { analyzeCv, searchJobs, type ProfileError, type SearchError } from "@/lib/client/api";
import { screenAt, STEPS, urlOf, type Step } from "@/lib/client/history";
import { browserCountry, draftFromProfile, emptyDraft, searchRequest, type SearchRequest } from "@/lib/client/profile";
import { resetTime } from "@/lib/client/reset";
import { resultsTitle } from "@/lib/client/results";
import { loadSession, saveSession, type Found } from "@/lib/client/session";
import { CV_ERRORS } from "@/lib/cv/pdf";
import type { MessageKey } from "@/lib/i18n";
import type { SearchResponse } from "@/lib/types";

const STEP_ICONS: Record<Step, IconName> = { cv: "file", profile: "user", results: "briefcase" };

export default function Home() {
  const { locale, t } = useI18n();
  const [step, setStep] = useState<Step>("cv");
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [restored, setRestored] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [found, setFound] = useState<Found | null>(null);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [pending, setPending] = useState<MessageKey | null>(null);
  const busy = pending !== null;
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const notice = useRef<HTMLParagraphElement>(null);
  const run = useRef(0);

  useEffect(() => {
    const saved = loadSession();
    if (saved) {
      setDraft(saved.draft);
      setFound(saved.found);
    } else {
      setDraft((current) => ({ ...current, country: browserCountry(navigator.languages) }));
    }
    const at = screenAt(window.location.hash, Boolean(saved?.found));
    window.history.replaceState(null, "", urlOf(at, window.location.pathname));
    setStep(at);
    setRestored(true);
  }, []);

  useEffect(() => {
    if (restored) saveSession({ draft, found });
  }, [restored, draft, found]);

  useEffect(() => {
    if (busy) return;
    opener.current?.focus({ preventScroll: true });
    opener.current = null;
  }, [busy]);

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  useEffect(() => {
    if (problem && !busy) notice.current?.scrollIntoView({ block: "nearest" });
  }, [problem, busy]);

  useEffect(() => {
    const travel = () => {
      document.querySelector<HTMLDialogElement>("dialog.sheet[open]")?.close();
      cancel();
      moved.current = true;
      setProblem(null);
      setStep(screenAt(window.location.hash, found !== null));
    };
    window.addEventListener("popstate", travel);
    return () => window.removeEventListener("popstate", travel);
  }, [found]);

  const go = (next: Step, error: MessageKey | null = null) => {
    if (next !== step) window.history.pushState(null, "", urlOf(next, window.location.pathname));
    moved.current = true;
    setProblem(error);
    setStep(next);
  };

  const home = () => {
    if (busy) return;
    go("cv");
    window.scrollTo(0, 0);
  };

  const cancel = () => {
    run.current++;
    setPending(null);
  };

  const during = async <T,>(message: MessageKey, work: Promise<T>) => {
    opener.current = document.activeElement as HTMLElement | null;
    setPending(message);
    const id = ++run.current;
    try {
      const result = await work;
      return id === run.current ? result : null;
    } finally {
      if (id === run.current) setPending(null);
    }
  };

  const analyze = async (file: File) => {
    setProblem(null);
    const result = await during("cv.reading", analyzeCv(file));
    if (!result) return;
    if ("error" in result) {
      const wrongFile = (CV_ERRORS as readonly string[]).includes(result.error);
      return go(wrongFile ? "cv" : "profile", `error.${result.error satisfies ProfileError}`);
    }
    setDraft((current) => draftFromProfile(current, result.profile));
    go("profile");
  };

  const search = async (request: SearchRequest, fresh = false) => {
    setProblem(null);
    const result = await during("profile.searching", searchJobs(request, fresh));
    if (!result) return;
    if ("error" in result) return setProblem(`searchError.${result.error satisfies SearchError}`);
    setFound((previous) => ({ response: result.response, request, id: (previous?.id ?? 0) + 1 }));
    go("results");
  };

  const searchDraft = () => search(searchRequest(draft, locale));

  const reachable: Record<Step, boolean> = { cv: true, profile: true, results: found !== null };
  const count = found?.response.jobs.length ?? 0;
  const titles: Record<Step, () => string> = {
    cv: () => t("cv.title"),
    profile: () => t("profile.title"),
    results: () => t(resultsTitle(count), { n: count }),
  };
  const title = titles[step]();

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
                    <Icon name={STEP_ICONS[name]} />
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
              {step === "cv" && (
                <>
                  <p className="lead">{t("about.what")}</p>
                  <section className="how-it-works" aria-labelledby="how-title">
                    <h2 id="how-title">{t("about.title")}</h2>
                    <ol className="how">
                      {STEPS.map((name) => (
                        <li key={name}>
                          <h3>{t(`steps.${name}`)}</h3>
                          <p>{t(`home.${name}`)}</p>
                        </li>
                      ))}
                    </ol>
                  </section>
                </>
              )}
              {step === "profile" && <p className="lead">{t("profile.intro")}</p>}
              {step === "results" && found && (
                <div className="actions paired">
                  <button className="button" type="button" data-testid="refresh" disabled={busy} onClick={() => search(found.request, true)}>
                    <Icon name="refresh" />
                    {t("results.refresh")}
                  </button>
                  <button className="button quiet" type="button" disabled={busy} onClick={() => go("profile")}>
                    <Icon name="pencil" />
                    {t("results.editProfile")}
                  </button>
                </div>
              )}
            </div>
            <div className="content stack">
              {problem && step !== "results" && <p ref={notice} className="notice" data-testid="notice" role="alert">
                  <Icon name="info" />
                  {t(problem, { time: resetTime(locale) })}
                </p>}
              {step === "cv" && <CvUpload
                  busy={busy}
                  file={file}
                  consent={consent}
                  onFile={(next) => {
                    setFile(next);
                    setProblem(null);
                  }}
                  onConsent={setConsent}
                  onAnalyze={analyze}
                  onManual={() => go("profile")}
                />}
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
                  <Results key={found.id} response={found.response} skills={found.request.profile.skills} busy={busy} />
                </div>
              )}
            </div>
          </div>
        <footer className="site-foot">
          <PrivacyLink testId="privacy-link">
            <Icon name="lock" />
            {t("privacy.link")}
          </PrivacyLink>
          <MachineNotice link={<PrivacyLink original>{t("privacy.original")}</PrivacyLink>} />
          <Signature />
        </footer>
      </main>
      <Loading label={pending ? t(pending) : ""} cancelLabel={t("loading.cancel")} onCancel={cancel} />
    </HomeContext>
  );
}
