"use client";

import { useEffect, useId, useRef, useState } from "react";

type Props = { label: string; cancelLabel: string; onCancel: () => void };

export function Loading({ label, cancelLabel, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState("");
  const text = useId();

  useEffect(() => {
    const element = dialog.current!;
    if (label && !element.open) element.showModal();
    if (!label && element.open) element.close();
    setShown(label);
  }, [label]);

  return (
    <dialog
      ref={dialog}
      className="busy"
      data-testid="loading"
      aria-labelledby={text}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClose={(event) => {
        if (label && !event.currentTarget.open) event.currentTarget.showModal();
      }}
    >
      <span className="scan" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <p id={text} role="status">{shown}</p>
      <button type="button" className="button quiet" data-testid="cancel" onClick={onCancel}>
        {cancelLabel}
      </button>
    </dialog>
  );
}
