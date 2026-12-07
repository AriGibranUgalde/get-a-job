"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { catalogs, format, pickLocale, type Locale, type MessageKey } from "@/lib/i18n";

const LocaleContext = createContext<Locale>("es");
const subscribe = () => () => {};

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore<Locale>(subscribe, () => pickLocale(navigator.languages), () => "es");
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useI18n() {
  const locale = useContext(LocaleContext);
  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => format(catalogs[locale], key, vars),
    [locale],
  );
  return { locale, t };
}
