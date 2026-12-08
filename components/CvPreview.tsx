"use client";

import { useEffect, useRef, useState } from "react";
import { drawFirstPage } from "@/lib/cv/pdf";

export function CvPreview({ file }: { file: File }) {
  const frame = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let current = true;
    const canvas = document.createElement("canvas");
    drawFirstPage(file, canvas)
      .then(() => {
        if (!current) return;
        frame.current?.replaceChildren(canvas);
        setReady(true);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [file]);

  return <div ref={frame} className="preview" data-testid="cv-preview" data-ready={ready || undefined} aria-hidden="true" />;
}
