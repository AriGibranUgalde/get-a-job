"use client";

import { useMemo, type FormEvent } from "react";
import { useI18n } from "@/components/I18nProvider";
import { countryOptions } from "@/lib/client/countries";
import { WORK_MODES, type Draft } from "@/lib/client/profile";
import type { MessageKey } from "@/lib/i18n";

type Props = { draft: Draft; busy: boolean; onChange: (draft: Draft) => void; onSearch: () => void };

export function ProfileForm({ draft, busy, onChange, onSearch }: Props) {
  const { locale, t } = useI18n();
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch();
  };

  const listField = (name: "relatedTitles" | "skills" | "languages", label: MessageKey) => (
    <div className="field">
      <label htmlFor={name}>{t(label)}</label>
      <textarea
        id={name}
        rows={2}
        dir="auto"
        value={draft[name]}
        aria-describedby={`${name}-hint`}
        onChange={(event) => set({ [name]: event.target.value })}
      />
      <p id={`${name}-hint`} className="hint">{t("profile.list")}</p>
    </div>
  );

  return (
    <form className="stack" onSubmit={submit} aria-busy={busy}>
      <p className="lead">{t("profile.intro")}</p>
      <fieldset className="stack plain" disabled={busy}>
        <div className="row">
          <div className="field grow">
            <label htmlFor="title">{t("profile.role")}</label>
            <input
              id="title"
              required
              pattern=".*\S.*"
              maxLength={80}
              dir="auto"
              value={draft.title}
              onChange={(event) => set({ title: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="years">{t("profile.years")}</label>
            <input
              id="years"
              type="number"
              inputMode="numeric"
              required
              min={0}
              max={60}
              value={draft.yearsExperience}
              onChange={(event) => set({ yearsExperience: event.target.value })}
            />
          </div>
        </div>
        {listField("relatedTitles", "profile.related")}
        {listField("skills", "profile.skills")}
        {listField("languages", "profile.languages")}
        <fieldset className="field plain" aria-describedby="modes-hint">
          <legend>{t("profile.modes")}</legend>
          <div className="choices">
            {WORK_MODES.map((mode) => (
              <label key={mode} className="check">
                <input
                  type="checkbox"
                  checked={draft.modes.includes(mode)}
                  onChange={(event) =>
                    set({ modes: event.target.checked ? [...draft.modes, mode] : draft.modes.filter((item) => item !== mode) })
                  }
                />
                <span>{t(`mode.${mode}`)}</span>
              </label>
            ))}
          </div>
          <p id="modes-hint" className="hint">{t("profile.modesHint")}</p>
        </fieldset>
        <div className="row">
          <div className="field grow">
            <label htmlFor="country">{t("profile.country")}</label>
            <select id="country" value={draft.country} onChange={(event) => set({ country: event.target.value })}>
              <option value="">{t("profile.anyCountry")}</option>
              {countries.map(({ code, name }) => (
                <option key={code} value={code}>{name}</option>
              ))}
            </select>
          </div>
          <div className="field grow">
            <label htmlFor="region">{t("profile.region")}</label>
            <input
              id="region"
              maxLength={80}
              dir="auto"
              value={draft.region}
              aria-describedby="region-hint"
              onChange={(event) => set({ region: event.target.value })}
            />
            <p id="region-hint" className="hint">{t("profile.optional")}</p>
          </div>
        </div>
      </fieldset>
      <p className="hint">{t("profile.notice")}</p>
      <div className="actions">
        <button className="button" disabled={busy}>{t("profile.submit")}</button>
      </div>
      <p role="status" className="status">{busy ? t("profile.searching") : ""}</p>
    </form>
  );
}
