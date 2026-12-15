"use client";

import { useMemo, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { useI18n } from "@/components/I18nProvider";
import { isBundled, languageName, languageOptions } from "@/lib/i18n";

const subscribe = () => () => {};

export function LanguageSelect() {
  const { locale, chosen, choose, t } = useI18n();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [ready, others] = useMemo(() => {
    if (!mounted) return [[{ code: chosen, name: languageName(chosen, locale) ?? chosen }], []];
    const list = languageOptions(locale, chosen);
    return [list.filter(({ code }) => isBundled(code)), list.filter(({ code }) => !isBundled(code))];
  }, [mounted, chosen, locale]);
  const option = ({ code, name }: { code: string; name: string }) => <option key={code} value={code}>{name}</option>;

  return (
    <label className="language">
      <span className="sr-only">{t("language.label")}</span>
      <span className="select">
        <Icon name="globe" />
        <select data-testid="language" value={chosen} onChange={(event) => choose(event.target.value)}>
          {ready.map(option)}
          {others.length > 0 && <hr />}
          {others.map(option)}
        </select>
      </span>
    </label>
  );
}
