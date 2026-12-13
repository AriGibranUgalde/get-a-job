"use client";

import { useI18n } from "@/components/I18nProvider";
import { Problem } from "@/components/Problem";

export default function ErrorPage({ retry }: { retry: () => void }) {
  const { t } = useI18n();

  return (
    <Problem testId="crash" title="crash.title" text="crash.text">
      <button className="button" type="button" onClick={retry}>
        {t("crash.retry")}
      </button>
    </Problem>
  );
}
