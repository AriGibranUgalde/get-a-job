"use client";

import { useState, type FormEvent } from "react";
import { useI18n } from "@/components/I18nProvider";
import { LanguageChips } from "@/components/LanguageChips";
import { Loading } from "@/components/Loading";
import { PlaceFields, RoleFields } from "@/components/SearchFields";
import type { Draft, SearchRequest } from "@/lib/client/profile";
import type { MessageKey } from "@/lib/i18n";

type Props = {
  draft: Draft;
  applied: SearchRequest;
  busy: boolean;
  problem: MessageKey | null;
  announcement: string;
  onChange: (draft: Draft) => void;
  onApply: () => void;
};

export function Filters({ draft, applied, busy, problem, announcement, onChange, onApply }: Props) {
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const summary = [
    applied.profile.title,
    applied.country ? new Intl.DisplayNames([locale], { type: "region" }).of(applied.country) : t("profile.anyCountry"),
    applied.region,
    ...applied.modes.map((mode) => t(`mode.${mode}`)),
  ]
    .filter(Boolean)
    .join(", ");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) onApply();
  };

  return (
    <section className="filters" data-open={open || undefined} aria-labelledby="filters">
      <h2 id="filters">{t("filters.title")}</h2>
      <button
        type="button"
        className="filters-toggle"
        aria-expanded={open}
        aria-controls="filters-form"
        onClick={() => setOpen(!open)}
      >
        <strong>{t("filters.title")}</strong>
        <span dir="auto">{summary}</span>
      </button>
      <form id="filters-form" className="stack" onSubmit={submit} aria-busy={busy}>
        <RoleFields draft={draft} onChange={onChange} />
        <PlaceFields draft={draft} onChange={onChange} />
        <LanguageChips chosen={draft.languages} onChange={(languages) => onChange({ ...draft, languages })} />
        <p className="hint">{t("filters.quota")} {t("profile.notice")}</p>
      </form>
      <div className="filters-foot">
        {problem && <p className="notice" data-testid="notice" role="alert">{t(problem)}</p>}
        <Loading label={busy ? t("profile.searching") : ""} />
        <button className="button" form="filters-form" data-testid="apply-filters" aria-disabled={busy}>{t("filters.apply")}</button>
      </div>
      <p className="sr-only" role="status">{announcement}</p>
    </section>
  );
}
