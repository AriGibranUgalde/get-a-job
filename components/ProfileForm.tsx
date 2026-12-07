"use client";

import { useMemo, type FormEvent } from "react";
import { useI18n } from "@/components/I18nProvider";
import { Loading } from "@/components/Loading";
import { countryOptions } from "@/lib/client/countries";
import { browserCountry, WORK_MODES, type Draft } from "@/lib/client/profile";
import type { MessageKey } from "@/lib/i18n";

type Props = { draft: Draft; busy: boolean; onChange: (draft: Draft) => void; onSearch: () => void };

export function ProfileForm({ draft, busy, onChange, onSearch }: Props) {
  const { locale, t } = useI18n();
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const local = useMemo(() => browserCountry(navigator.languages), []);
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const nearby = [draft.detectedCountry, local, "MX"];
  const suggested = countries.filter(({ code }) => nearby.includes(code));
  const option = ({ code, name }: { code: string; name: string }) => <option key={code} value={code}>{name}</option>;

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
    <form className="panel" onSubmit={submit} aria-busy={busy}>
      <fieldset className="plain" disabled={busy}>
        <section className="group">
          <h2>{t("profile.sectionRole")}</h2>
          <div className="stack">
            <div className="row">
              <div className="field grow">
                <label htmlFor="title">{t("profile.role")}</label>
                <input
                  id="title"
                  data-testid="profile-title"
                  required
                  pattern=".*\S.*"
                  maxLength={80}
                  dir="auto"
                  value={draft.title}
                  onChange={(event) => set({ title: event.target.value })}
                />
              </div>
              <div className="field years">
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
          </div>
        </section>
        <section className="group">
          <h2>{t("profile.sectionSkills")}</h2>
          <div className="stack">
            {listField("skills", "profile.skills")}
            {listField("languages", "profile.languages")}
          </div>
        </section>
        <section className="group">
          <h2>{t("profile.sectionPlace")}</h2>
          <div className="stack">
            <fieldset className="field plain" aria-describedby="modes-hint">
              <legend>{t("profile.modes")}</legend>
              <div className="choices">
                {WORK_MODES.map((mode) => (
                  <label key={mode} className="check chip">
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
                <select
                  id="country"
                  value={draft.country}
                  aria-describedby={draft.country ? undefined : "country-hint"}
                  onChange={(event) => set({ country: event.target.value })}
                >
                  <option value="">{t("profile.anyCountry")}</option>
                  <optgroup label={t("profile.suggestedCountries")}>{suggested.map(option)}</optgroup>
                  <optgroup label={t("profile.allCountries")}>{countries.map(option)}</optgroup>
                </select>
                {!draft.country && <p id="country-hint" className="hint">{t("profile.anyCountryHint")}</p>}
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
          </div>
        </section>
      </fieldset>
      <div className="body stack foot">
        <div className="submit">
          <p className="hint">{t("profile.notice")}</p>
          <button className="button" data-testid="search" disabled={busy}>{t("profile.submit")}</button>
        </div>
        <Loading label={busy ? t("profile.searching") : ""} />
      </div>
    </form>
  );
}
