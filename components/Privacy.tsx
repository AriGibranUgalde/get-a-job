"use client";

import type { ReactNode } from "react";
import { Bar } from "@/components/Bar";
import { Icon, type IconName } from "@/components/Icon";
import { useI18n } from "@/components/I18nProvider";
import { MachineNotice } from "@/components/MachineNotice";
import { Signature } from "@/components/Signature";
import { CONTACT } from "@/lib/client/contact";
import { catalogs, format, type MessageKey } from "@/lib/i18n";

const SECTIONS: [MessageKey, MessageKey[], IconName][] = [
  ["privacy.cvTitle", ["privacy.pdf", "privacy.redaction"], "file"],
  ["privacy.aiTitle", ["privacy.aiIntro", "privacy.aiCv", "privacy.aiProfile", "privacy.aiTerm"], "sparkles"],
  ["privacy.storedTitle", ["privacy.notStored", "privacy.terms", "privacy.counters", "privacy.memory", "privacy.interface"], "server"],
  [
    "privacy.sourcesTitle",
    ["privacy.sourcesIntro", "privacy.sourcesPlace", "privacy.sourcesTitleOnly", "privacy.sourcesNone", "privacy.sourcesLinks"],
    "globe",
  ],
  ["privacy.browserTitle", ["privacy.session", "privacy.language", "privacy.cookies"], "browser"],
];

function useText(original: boolean) {
  const { t } = useI18n();
  return original ? (key: MessageKey) => format(catalogs.en, key) : t;
}

type Props = { original: boolean; level: 1 | 2; titleId?: string; originalLink: ReactNode; back?: ReactNode };

export function PrivacyText({ original, level, titleId, originalLink, back }: Props) {
  const text = useText(original);
  const Title = level === 1 ? "h1" : "h2";
  const Subtitle = level === 1 ? "h2" : "h3";

  return (
    <article className="policy" lang={original ? "en" : undefined} dir={original ? "ltr" : undefined}>
      <div className="policy-head">
        {back}
        <Title id={titleId}>{text("privacy.title")}</Title>
      </div>
      <p className="lead">{text("privacy.intro")}</p>
      {!original && <MachineNotice link={originalLink} />}
      {SECTIONS.map(([title, paragraphs, icon]) => (
        <section key={title}>
          <Subtitle>
            <Icon name={icon} />
            {text(title)}
          </Subtitle>
          {paragraphs.map((key) => (
            <p key={key}>{text(key)}</p>
          ))}
        </section>
      ))}
      <section>
        <Subtitle>
          <Icon name="mail" />
          {text("privacy.contactTitle")}
        </Subtitle>
        <p>{text("privacy.contactWho")}</p>
        <p dir="ltr">
          {CONTACT.name}, <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
        </p>
        <p>{text("privacy.contactRights")}</p>
      </section>
    </article>
  );
}

export function Privacy({ original }: { original: boolean }) {
  const { t } = useI18n();
  const text = useText(original);

  return (
    <main>
      <header className="top">
        <Bar />
      </header>
      <PrivacyText
        original={original}
        level={1}
        originalLink={<a href="/privacidad?original=1">{t("privacy.original")}</a>}
        back={
          <a className="icon-button back" href="/" aria-label={text("privacy.back")} title={text("privacy.back")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 12H5m6-6-6 6 6 6" />
            </svg>
          </a>
        }
      />
      <footer className="site-foot">
        <Signature />
      </footer>
    </main>
  );
}
