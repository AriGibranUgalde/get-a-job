"use client";

import { useEffect, useState, type InputHTMLAttributes, type KeyboardEvent } from "react";
import type { Option } from "@/lib/client/places";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "onSelect"> & {
  id: string;
  value: string;
  options: Option[];
  autoSelect?: boolean;
  onType: (text: string) => void;
  onPick: (value: string) => void;
};

export function Combobox({ id, value, options, autoSelect = false, onType, onPick, onBlur, ...input }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const shown = open && options.length > 0;
  const current = !shown ? -1 : active >= 0 ? Math.min(active, options.length - 1) : autoSelect && value ? 0 : -1;

  useEffect(() => {
    if (current >= 0) document.getElementById(`${id}-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [id, current]);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const pick = (option: Option) => {
    onPick(option.value);
    close();
  };

  const keys = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setOpen(true);
      setActive(shown && current >= 0 ? (current + step + options.length) % options.length : step > 0 ? 0 : options.length - 1);
    } else if (event.key === "Enter" && (current >= 0 || (autoSelect && value.trim()))) {
      event.preventDefault();
      if (current >= 0) pick(options[current]);
      else {
        onPick(value);
        close();
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (shown) close();
      else onType("");
    }
  };

  return (
    <div className="combobox">
      <input
        {...input}
        id={id}
        role="combobox"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={current >= 0 ? `${id}-${current}` : undefined}
        autoComplete="off"
        dir="auto"
        value={value}
        onChange={(event) => {
          onType(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={keys}
        onBlur={(event) => {
          close();
          onBlur?.(event);
        }}
      />
      <ul id={`${id}-list`} className="listbox" role="listbox" aria-labelledby={`${id}-label`} hidden={!shown}>
        {shown &&
          options.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === current}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option)}
            >
              {option.label}
            </li>
          ))}
      </ul>
    </div>
  );
}
