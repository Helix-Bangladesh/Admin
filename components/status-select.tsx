"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStatusTone, type StatusTone } from "@/lib/status-colors";

/**
 * A status dropdown that actually shows the colours.
 *
 * The native `<select>` cannot do this. Styling `<option>` is not supported in Chrome or
 * Safari at all on most platforms (the popup is drawn by the OS, and the browser ignores
 * `background`/`color` on the option), so a `<select>` with per-option classes renders as
 * the same list of plain rows it always was. This renders its own list instead, which
 * works everywhere.
 *
 * The trade is that everything a native select gave for free has to be built here:
 * keyboard navigation, ARIA roles, click-outside dismissal. That is why this is a
 * component rather than a `<div>` per page — the behaviour is written once. Anything that
 * needs a genuinely native control (an OS-drawn picker, form autofill) should keep using
 * `AdminSelect`.
 */

export type StatusSelectOption = {
  value: string;
  label: string;
  /**
   * The colour. Omit it to derive the tone from the label; pass `null` for a row that
   * should have no colour at all, such as an "All statuses" entry.
   */
  tone?: StatusTone | null;
};

type StatusSelectProps = {
  value: string;
  options: StatusSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Shown on the trigger when `value` matches no option. */
  placeholder?: string;
  className?: string;
};

export function StatusSelect({
  value,
  options,
  onChange,
  disabled = false,
  placeholder = "Select a status",
  className,
}: StatusSelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const triggerId = `${listId}-trigger`;

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const selectedTone = selected ? resolveTone(selected) : null;

  /**
   * Closing on an outside pointer press.
   *
   * `mousedown`/`touchstart` rather than `click`: by the time a `click` fires the browser
   * has already moved focus, and a list that closes on `blur` closes before the option's
   * own click handler runs.
   */
  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [open]);

  /**
   * Open with the highlight already on the current value, so pressing Enter opens the list
   * and Enter again is a no-op rather than an accidental change. Done here rather than in
   * an effect: setting state inside an effect on every open would re-render the whole
   * subtree for something the handler already knows.
   */
  function openList() {
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  function commit(index: number) {
    const option = options[index];

    if (!option) {
      return;
    }

    onChange(option.value);
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) {
      return;
    }

    if (!open) {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openList();
      }

      return;
    }

    switch (event.key) {
      case "Escape":
        event.preventDefault();
        setOpen(false);
        return;
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex((index) => Math.min(index + 1, options.length - 1));
        return;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((index) => Math.max(index - 1, 0));
        return;
      case "Home":
        event.preventDefault();
        setActiveIndex(0);
        return;
      case "End":
        event.preventDefault();
        setActiveIndex(options.length - 1);
        return;
      case "Enter":
      case " ":
        event.preventDefault();
        commit(activeIndex);
        return;
      case "Tab":
        setOpen(false);
        return;
      default:
        return;
    }
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative", className)}
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        id={triggerId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-[#e8e8e5] bg-white px-3 py-2 text-left text-sm shadow-sm outline-none transition-colors focus:border-[#e5161d] focus:ring-2 focus:ring-[#e5161d]/20 disabled:cursor-not-allowed disabled:bg-[#f4f4f2] disabled:opacity-70"
      >
        <span className="flex min-w-0 items-center gap-2">
          {selectedTone ? (
            <span className={cn("h-2 w-2 shrink-0 rounded-full", selectedTone.dot)} aria-hidden="true" />
          ) : null}
          <span
            className={cn("truncate font-medium", selectedTone ? selectedTone.text : "text-[#55555b]")}
          >
            {selected?.label ?? placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-[#97979d] transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={triggerId}
          className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-[#e8e8e5] bg-white p-1 shadow-[0_10px_30px_rgba(40,30,25,0.12)]"
        >
          {options.map((option, index) => {
            const tone = resolveTone(option);
            const isSelected = option.value === value;
            const isActive = index === activeIndex;

            return (
              <li key={option.value || "all"} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => commit(index)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left text-sm font-medium transition-colors",
                    // The per-option colour the caller asked for. `ring-current` on the
                    // highlighted row takes its colour from the label, so an extra class
                    // per tone is not needed to show which row is under the cursor.
                    tone ? tone.chip : "text-[#0b0b0c]",
                    isActive && "ring-1 ring-inset ring-current",
                  )}
                >
                  <span
                    className={cn("h-2 w-2 shrink-0 rounded-full", tone ? tone.dot : "bg-transparent")}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {isSelected ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

/** The tone for an option: explicit when given, derived from the label otherwise. */
function resolveTone(option: StatusSelectOption): StatusTone | null {
  if (option.tone === null) {
    return null;
  }

  return option.tone ?? getStatusTone(option.label);
}
