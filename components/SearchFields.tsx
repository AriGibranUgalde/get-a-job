"use client";

import { useMemo } from "react";
import { Combobox } from "@/components/Combobox";
import { Icon, type IconName } from "@/components/Icon";
import { useI18n } from "@/components/I18nProvider";
import { countryOptions } from "@/lib/client/countries";
import { regionOptions, suggest } from "@/lib/client/places";
import { browserCountry, WORK_MODES, type Draft } from "@/lib/client/profile";
import type { WorkMode } from "@/lib/types";

type Props = { draft: Draft; onChange: (draft: Draft) => void };

const MODE_ICONS: Record<WorkMode, IconName> = { remote: "home", hybrid: "swap", onsite: "building" };

export function RoleFields({ draft, onChange, testId }: Props & { testId?: string }) {
  const { t } = useI18n();

  return (
    <div className="row">
      <div className="field grow">
        <label htmlFor="title">{t("profile.role")}</label>
        <input
          id="title"
          data-testid={testId}
          required
          pattern=".*\S.*"
          maxLength={80}
          dir="auto"
          value={draft.title}
          onChange={(event) => onChange({ ...draft, title: event.target.value })}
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
          onChange={(event) => onChange({ ...draft, yearsExperience: event.target.value })}
        />
      </div>
    </div>
  );
}

export function PlaceFields({ draft, onChange }: Props) {
  const { locale, t } = useI18n();
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const local = useMemo(() => browserCountry(navigator.languages), []);
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const nearby = [draft.detectedCountry, local, "MX"];
  const suggested = countries.filter(({ code }) => nearby.includes(code));
  const option = ({ code, name }: { code: string; name: string }) => <option key={code} value={code}>{name}</option>;
  const places = regionOptions(draft.country);
  const setRegion = (value: string) => set({ region: value });
  const region = { id: "region", maxLength: 80, value: draft.region, "aria-describedby": "region-hint" };

  return (
    <>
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
              <Icon name={MODE_ICONS[mode]} />
              <span>{t(`mode.${mode}`)}</span>
            </label>
          ))}
        </div>
        <p id="modes-hint" className="hint">{t("profile.modesHint")}</p>
      </fieldset>
      <div className="row">
        <div className="field grow">
          <label htmlFor="country">{t("profile.country")}</label>
          <div className="select">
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
          </div>
          {!draft.country && <p id="country-hint" className="hint">{t("profile.anyCountryHint")}</p>}
        </div>
        <div className="field grow">
          <label id="region-label" htmlFor="region">{t("profile.region")}</label>
          {places.length ? (
            <Combobox {...region} options={suggest(places, draft.region)} onType={setRegion} onPick={setRegion} />
          ) : (
            <input {...region} dir="auto" onChange={(event) => setRegion(event.target.value)} />
          )}
          <p id="region-hint" className="hint">{t("profile.optional")}</p>
        </div>
      </div>
    </>
  );
}
