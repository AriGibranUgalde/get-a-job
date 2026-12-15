"use client";

import { Icon } from "@/components/Icon";
import { useI18n } from "@/components/I18nProvider";
import { CONTACT } from "@/lib/client/contact";

export function Signature() {
  const { t } = useI18n();

  return (
    <div className="signature">
      <p>{t("app.name")}</p>
      <p>{t("footer.developedBy", { name: CONTACT.shortName })}</p>
      <a href={`mailto:${CONTACT.email}`} dir="ltr">
        <Icon name="mail" />
        {CONTACT.email}
      </a>
    </div>
  );
}
