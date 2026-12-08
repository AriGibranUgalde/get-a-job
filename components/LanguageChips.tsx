"use client";

import { useMemo, useState } from "react";
import { Combobox } from "@/components/Combobox";
import { useI18n } from "@/components/I18nProvider";
import { addLanguage, hasLanguage, languageChoices, leaveLanguage, MAX_LANGUAGES } from "@/lib/client/languages";
import { suggest } from "@/lib/client/places";

type Props = { chosen: string[]; onChange: (chosen: string[]) => void };

export function LanguageChips({ chosen, onChange }: Props) {
  const { locale, t } = useI18n();
  const [text, setText] = useState("");
  const choices = useMemo(() => languageChoices(chosen, locale), [chosen, locale]);
  const full = chosen.length >= MAX_LANGUAGES;
  const typed = text.trim();
  const found = suggest(choices, typed);
  const unlisted = typed && !hasLanguage(chosen, typed, locale) && !found.some((option) => hasLanguage([option.value], typed, locale));
  const options = full ? [] : unlisted ? [...found, { value: typed, label: t("languages.add", { name: typed }), terms: [] }] : found;

  const add = (name: string) => {
    onChange(addLanguage(chosen, name, locale));
    setText("");
  };

  const remove = (name: string) => {
    onChange(chosen.filter((item) => item !== name));
    document.getElementById("languages")?.focus();
  };

  return (
    <div className="field">
      <label id="languages-label" htmlFor="languages">{t("profile.languages")}</label>
      <div
        className="token-field"
        onMouseDown={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          document.getElementById("languages")?.focus();
        }}
      >
        {chosen.length > 0 && (
          <ul className="tags">
            {chosen.map((name) => (
              <li key={name}>
                <span dir="auto">{name}</span>
                <button type="button" aria-label={t("languages.remove", { name })} title={t("languages.remove", { name })} onClick={() => remove(name)}>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m4 4 8 8M12 4l-8 8" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Combobox
          id="languages"
          value={text}
          options={options}
          autoSelect
          maxLength={80}
          aria-describedby={full ? "languages-hint" : undefined}
          onType={setText}
          onPick={add}
          onBlur={() => {
            if (!typed) return;
            const next = leaveLanguage(chosen, typed, locale);
            if (next !== chosen) onChange(next);
            setText("");
          }}
        />
      </div>
      {full && <p id="languages-hint" className="hint">{t("languages.max", { n: MAX_LANGUAGES })}</p>}
    </div>
  );
}
