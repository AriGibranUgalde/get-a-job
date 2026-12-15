"use client";

import type { ReactNode } from "react";
import { Bar } from "@/components/Bar";
import { Icon } from "@/components/Icon";
import { useI18n } from "@/components/I18nProvider";
import type { MessageKey } from "@/lib/i18n";

type Props = { title: MessageKey; text: MessageKey; testId: string; children?: ReactNode };

export function Problem({ title, text, testId, children }: Props) {
  const { t } = useI18n();

  return (
    <main>
      <header className="top">
        <Bar />
      </header>
      <div className="intro" data-testid={testId}>
        <span className="problem-icon">
          <Icon name={testId === "not-found" ? "compass" : "alert"} />
        </span>
        <h1>{t(title)}</h1>
        <p className="lead">{t(text)}</p>
        {children}
        <a className="button quiet" href="/">
          <Icon name="search" />
          {t("privacy.back")}
        </a>
      </div>
    </main>
  );
}
