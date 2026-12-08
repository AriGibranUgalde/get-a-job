"use client";

import type { FormEvent } from "react";
import { useI18n } from "@/components/I18nProvider";
import { LanguageChips } from "@/components/LanguageChips";
import { Loading } from "@/components/Loading";
import { PlaceFields, RoleFields } from "@/components/SearchFields";
import type { Draft } from "@/lib/client/profile";
import type { MessageKey } from "@/lib/i18n";

type Props = { draft: Draft; busy: boolean; onChange: (draft: Draft) => void; onSearch: () => void };

export function ProfileForm({ draft, busy, onChange, onSearch }: Props) {
  const { t } = useI18n();
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch();
  };

  const listField = (name: "relatedTitles" | "skills", label: MessageKey) => (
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
    <form onSubmit={submit} aria-busy={busy}>
      <fieldset className="plain" disabled={busy}>
        <section className="group">
          <h2>{t("profile.sectionRole")}</h2>
          <div className="stack">
            <RoleFields draft={draft} onChange={onChange} testId="profile-title" />
            {listField("relatedTitles", "profile.related")}
          </div>
        </section>
        <section className="group">
          <h2>{t("profile.sectionSkills")}</h2>
          <div className="stack">
            {listField("skills", "profile.skills")}
            <LanguageChips chosen={draft.languages} onChange={(languages) => set({ languages })} />
          </div>
        </section>
        <section className="group">
          <h2>{t("profile.sectionPlace")}</h2>
          <div className="stack">
            <PlaceFields draft={draft} onChange={onChange} />
          </div>
        </section>
      </fieldset>
      <div className="stack foot">
        <div className="submit">
          <p className="hint">{t("profile.notice")}</p>
          <button className="button" data-testid="search" disabled={busy}>{t("profile.submit")}</button>
        </div>
        <Loading label={busy ? t("profile.searching") : ""} />
      </div>
    </form>
  );
}
