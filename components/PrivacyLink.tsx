"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Brand } from "@/components/Brand";
import { useI18n } from "@/components/I18nProvider";
import { PrivacyText } from "@/components/Privacy";

type Props = { original?: boolean; testId?: string; disabled?: boolean; className?: string; children: ReactNode };

export function PrivacyLink({ original = false, testId, disabled = false, className, children }: Props) {
  const { t } = useI18n();
  const [shown, setShown] = useState<{ original: boolean } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const title = useId();

  useEffect(() => {
    if (!shown || dialog.current?.open) return;
    dialog.current?.showModal();
    closer.current?.focus();
  }, [shown]);

  useEffect(() => {
    if (!shown) return;
    const close = () => dialog.current?.close();
    window.addEventListener("popstate", close, true);
    return () => window.removeEventListener("popstate", close, true);
  }, [shown]);

  const open = (event: MouseEvent, next: boolean) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!disabled) setShown({ original: next });
  };

  return (
    <>
      <a
        className={className}
        href={original ? "/privacidad?original=1" : "/privacidad"}
        data-testid={testId}
        aria-disabled={disabled || undefined}
        onClick={(event) => open(event, original)}
      >
        {children}
      </a>
      {shown &&
        createPortal(
          <dialog
            ref={dialog}
            className="sheet"
            data-testid="privacy-dialog"
            aria-labelledby={title}
            onClose={() => setShown(null)}
            onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
          >
            <div className="sheet-body">
              <div className="sheet-top">
                <Brand onLeave={() => dialog.current?.close()} />
                <button
                  ref={closer}
                  type="button"
                  className="icon-button"
                  data-testid="privacy-close"
                  aria-label={t("privacy.close")}
                  title={t("privacy.close")}
                  onClick={() => dialog.current?.close()}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <PrivacyText
                original={shown.original}
                titleId={title}
                level={2}
                originalLink={<a href="/privacidad?original=1" onClick={(event) => open(event, true)}>{t("privacy.original")}</a>}
              />
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
