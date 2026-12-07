"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useI18n } from "@/components/I18nProvider";
import { catalogs, isBundled, LANGUAGES } from "@/lib/i18n";

const subscribe = () => () => {};

function label(code: string, locale: string) {
  const own = Intl.DisplayNames.supportedLocalesOf([code]).length ? code : locale;
  const name = new Intl.DisplayNames([own], { type: "language" }).of(code) ?? code;
  return name.charAt(0).toLocaleUpperCase(own) + name.slice(1);
}

export function LanguageSelect() {
  const { locale, chosen, choose, t } = useI18n();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [ready, others] = useMemo(() => {
    const named = (codes: string[]) => codes.map((code) => ({ code, name: label(code, locale) }));
    if (!mounted) return [named([chosen]), []];
    return [
      named(Object.keys(catalogs)),
      named(LANGUAGES.filter((code) => !isBundled(code))).sort((a, b) => a.name.localeCompare(b.name, locale)),
    ];
  }, [mounted, chosen, locale]);
  const option = ({ code, name }: { code: string; name: string }) => <option key={code} value={code}>{name}</option>;

  return (
    <label className="language">
      <span className="sr-only">{t("language.label")}</span>
      <select data-testid="language" value={chosen} onChange={(event) => choose(event.target.value)}>
        {ready.map(option)}
        {others.length > 0 && <hr />}
        {others.map(option)}
      </select>
    </label>
  );
}
