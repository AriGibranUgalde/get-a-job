"use client";

import { createContext, useContext, type MouseEvent } from "react";
import { useI18n } from "@/components/I18nProvider";

export const HomeContext = createContext<(() => void) | null>(null);

export function Brand({ onLeave }: { onLeave?: () => void }) {
  const { t } = useI18n();
  const home = useContext(HomeContext);

  const click = (event: MouseEvent) => {
    if (!home || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onLeave?.();
    home();
  };

  return (
    <a className="brand" href="/" data-testid="brand" onClick={click}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path className="paper" d="M6 3h14l6 6v20H6z" />
        <path className="mark" d="M10 13h12v6H10z" />
        <path className="ink" d="M10 10h7M10 16h12M10 23h12" />
      </svg>
      {t("app.name")}
    </a>
  );
}
