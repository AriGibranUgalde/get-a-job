"use client";

import { Bar } from "@/components/Bar";
import { useI18n } from "@/components/I18nProvider";
import { MachineNotice } from "@/components/MachineNotice";
import { catalogs, format, type MessageKey } from "@/lib/i18n";

const SECTIONS: [MessageKey, MessageKey[]][] = [
  ["privacy.cvTitle", ["privacy.pdf", "privacy.redaction"]],
  ["privacy.aiTitle", ["privacy.aiIntro", "privacy.aiCv", "privacy.aiProfile", "privacy.aiTerm"]],
  ["privacy.storedTitle", ["privacy.notStored", "privacy.terms", "privacy.counters", "privacy.memory", "privacy.interface"]],
  [
    "privacy.sourcesTitle",
    ["privacy.sourcesIntro", "privacy.sourcesPlace", "privacy.sourcesTitleOnly", "privacy.sourcesNone", "privacy.sourcesLinks"],
  ],
  ["privacy.browserTitle", ["privacy.session", "privacy.language", "privacy.cookies"]],
];

export function Privacy({ original }: { original: boolean }) {
  const { t } = useI18n();
  const text = original ? (key: MessageKey) => format(catalogs.en, key) : t;

  return (
    <main>
      <header className="top">
        <Bar />
      </header>
      <article className="policy stack" lang={original ? "en" : undefined} dir={original ? "ltr" : undefined}>
        <div className="intro">
          <h1>{text("privacy.title")}</h1>
          <p className="lead">{text("privacy.intro")}</p>
          {!original && <MachineNotice />}
          <a href="/">{text("privacy.back")}</a>
        </div>
        <div className="panel">
          {SECTIONS.map(([title, paragraphs]) => (
            <section key={title} className="body stack">
              <h2>{text(title)}</h2>
              {paragraphs.map((key) => (
                <p key={key}>{text(key)}</p>
              ))}
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
