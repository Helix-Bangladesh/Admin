"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProductDuplicateMatch } from "@/lib/types/product";

type DuplicateProductsDialogProps = {
  open: boolean;
  matches: ProductDuplicateMatch[];
  /** "Cancel & Review" — stop and go inspect the product list. */
  onCancelReview: () => void;
  /** "Continue Anyway" — the admin confirmed this is a legitimate separate product. */
  onContinue: () => void;
};

/**
 * The confirmation shown when a save collides with an active duplicate warning.
 *
 * Advisory by design: the enforced rule (unique slug) is server-side; this dialog
 * only makes the admin choose between reviewing and proceeding, it never rejects.
 * Follows `ConfirmDialog`'s focus/escape/backdrop behaviour so it feels native.
 */
export function DuplicateProductsDialog({
  open,
  matches,
  onCancelReview,
  onContinue,
}: DuplicateProductsDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const continueRef = useRef<HTMLButtonElement | null>(null);
  const onCancelReviewRef = useRef(onCancelReview);
  const onContinueRef = useRef(onContinue);

  useEffect(() => {
    onCancelReviewRef.current = onCancelReview;
    onContinueRef.current = onContinue;
  }, [onCancelReview, onContinue]);

  useEffect(() => {
    if (!open) return;

    const previousFocus = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => continueRef.current?.focus());

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancelReviewRef.current();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/20 px-4 py-6 sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancelReviewRef.current();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-h-[calc(100dvh-3rem)] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-[0_18px_50px_rgba(31,27,23,0.12)]"
      >
        <h3 id={titleId} className="text-lg font-semibold">
          A similar product already exists
        </h3>
        <p id={descriptionId} className="mt-2 text-sm leading-6 text-muted-foreground">
          Please check before adding. These products may be the same item, or a
          different size, formulation or variant.
        </p>

        <ul className="mt-4 space-y-2">
          {matches.map((match) => (
            <li
              key={match.id}
              className="flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-background">
                {match.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={match.image}
                    alt={match.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="px-1 text-center text-[10px] text-muted-foreground">
                    No image
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {match.title}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[match.brand, match.volume].filter(Boolean).join(" · ") || "—"}
                </span>
              </span>
              <Link
                href={`/products/${match.id}`}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#b76e00] underline-offset-2 hover:underline"
              >
                Review
                <ExternalLink className="h-3 w-3" />
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" type="button" onClick={onCancelReview}>
            Cancel &amp; Review
          </Button>
          <Button ref={continueRef} type="button" onClick={onContinue}>
            Continue Anyway
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
