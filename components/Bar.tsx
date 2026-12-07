"use client";

import { useI18n } from "@/components/I18nProvider";
import { LanguageSelect } from "@/components/LanguageSelect";

export function Bar() {
  const { t } = useI18n();

  return (
    <div className="bar">
      <p className="brand">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path className="paper" d="M6 3h14l6 6v20H6z" />
          <path className="mark" d="M10 13h12v6H10z" />
          <path className="ink" d="M10 10h7M10 16h12M10 23h12" />
        </svg>
        {t("app.name")}
      </p>
      <LanguageSelect />
    </div>
  );
}
