"use client";

import { useEffect, useId, useRef, useState } from "react";

export function Loading({ label }: { label: string }) {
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
      onCancel={(event) => event.preventDefault()}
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
    </dialog>
  );
}
