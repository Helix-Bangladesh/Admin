import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    // Remove Latin diacritics only. Do NOT restrict the surviving characters to
    // a-z: Bangla (and other non-Latin) titles have no ASCII letters at all, and
    // the old `[^a-z0-9]` rule turned them into an empty slug. `\p{M}` is
    // required too — Bangla vowel signs are combining marks, not letters.
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\p{M}\u200c\u200d]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}
