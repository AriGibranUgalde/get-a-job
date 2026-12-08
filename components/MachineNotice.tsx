"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/components/I18nProvider";

export function MachineNotice({ link }: { link: ReactNode }) {
  const { machine, t } = useI18n();
  if (!machine) return null;

  return (
    <p className="hint">
      {t("privacy.machine")} {link}
    </p>
  );
}
