"use client";

import { useI18n } from "@/components/I18nProvider";

export function MachineNotice() {
  const { machine, t } = useI18n();
  if (!machine) return null;

  return (
    <p className="hint">
      {t("privacy.machine")} <a href="/privacidad?original=1" target="_blank">{t("privacy.original")}</a>
    </p>
  );
}
