"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  catalogs,
  direction,
  format,
  isBundled,
  isLanguage,
  pickLanguage,
  validTranslation,
  type MessageKey,
  type Translation,
} from "@/lib/i18n";

const STORAGE_KEY = "lang";
const listeners = new Set<() => void>();
let picked: string | null = null;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function saved(): string | null {
  try {
    const code = localStorage.getItem(STORAGE_KEY);
    return code && isLanguage(code) ? code : null;
  } catch {
    return null;
  }
}

const current = () => picked ?? saved() ?? pickLanguage(navigator.languages);

function choose(code: string) {
  picked = code;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {}
  listeners.forEach((listener) => listener());
}

const bundled = (code: keyof typeof catalogs): Translation => ({ messages: catalogs[code], code, machine: false });

const I18nContext = createContext({ chosen: "es", shown: bundled("es") });

export function I18nProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const chosen = useSyncExternalStore(subscribe, current, () => initial);
  const [remote, setRemote] = useState<Translation | null>(null);
  const shown = isBundled(chosen) ? bundled(chosen) : remote?.code === chosen ? remote : bundled("en");

  useEffect(() => {
    if (isBundled(chosen)) return;
    const controller = new AbortController();
    fetch(`/api/i18n?lang=${chosen}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data: Translation) => {
        if (validTranslation(catalogs.en, data.messages)) setRemote(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [chosen]);

  useEffect(() => {
    document.documentElement.lang = shown.code;
    document.documentElement.dir = direction(shown.code);
  }, [shown.code]);

  return <I18nContext value={{ chosen, shown }}>{children}</I18nContext>;
}

export function useI18n() {
  const { chosen, shown } = useContext(I18nContext);
  const { messages, code, machine } = shown;
  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => format(messages, key, vars),
    [messages],
  );
  return { locale: code, chosen, machine, choose, t };
}
