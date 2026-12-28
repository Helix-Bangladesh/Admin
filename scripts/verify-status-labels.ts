/**
 * P1.6.3 — the media badge label mapping.
 *
 * Run with: npm run verify:status-labels
 *
 * `formatStatusLabel` lived as a private helper inside a `"use client"` component,
 * where nothing could reach it. That is how it kept a latent bug: the function never
 * mentioned `"failed"`, so a failed item that had already been persisted was labelled
 * **"Saved"**. The fix extracts the function to `lib/media-status.ts` and this
 * harness pins it three ways:
 *
 *   A. the whole mapping, swept over EVERY (status × persistence) pair — the sweep
 *      is exhaustive by construction, because `MEDIA_STATUSES` / `MEDIA_PERSISTENCES`
 *      are derived from `Record<ProductMediaStatus, true>` and so cannot go stale,
 *   B. the property the bug violated: no `"failed"` input may ever produce a
 *      success-sounding label,
 *   C. the source shape: `failed` is checked BEFORE the persistence branch. Asserting
 *      only the outputs would miss a future edit that reorders the two branches and
 *      happens to keep the current table passing.
 *
 * §D is the control: the pre-P1.6.3 implementation is run through the same rules and
 * must fail them. Without it, this file would only prove that two strings match.
 *
 * Node runs this file as TypeScript by stripping types, so it must stay erasable
 * (no enums, no namespaces, no parameter properties).
 *
 * Exits non-zero if any check fails.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MEDIA_PERSISTENCES,
  MEDIA_STATUSES,
  formatStatusLabel,
} from "../lib/media-status.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP_ROOT = join(HERE, "..");
const HELPER_FILE = join(APP_ROOT, "lib", "media-status.ts");
const COMPONENT_FILE = join(APP_ROOT, "components", "product-image-manager.tsx");

const failures: string[] = [];

const check = (label: string, condition: boolean, detail?: string): void => {
  if (condition) {
    console.log(`  OK   ${label}`);
    return;
  }

  const suffix = detail ? ` — ${detail}` : "";
  console.log(`  FAIL ${label}${suffix}`);
  failures.push(`${label}${suffix}`);
};

const section = (title: string): void => {
  console.log(`\n=== ${title} ===`);
};

/** Strips comment-ONLY lines so the structural rules read code, not prose. */
const readSource = (file: string): string =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();

      return !(
        trimmed.startsWith("//") ||
        trimmed.startsWith("/*") ||
        trimmed.startsWith("*") ||
        trimmed.startsWith("*/")
      );
    })
    .join("\n");

/** Labels that must never describe a failure. */
const SUCCESS_WORDS = ["Saved", "Uploaded"];

/** The expected label for a pair. */
const expectedLabel = (status: string, persistence: string): string => {
  if (status === "legacy") return "Legacy URL";
  if (status === "failed") return "Failed";
  if (persistence === "pending-save") return "Uploaded";

  return "Saved";
};

/**
 * The pre-P1.6.3 implementation, verbatim. Used as the control in §D — it is the
 * regression this harness exists to catch.
 */
const preFixLabel = (status: string, persistence: string): string => {
  if (status === "legacy") return "Legacy URL";
  if (persistence === "pending-save") return "Uploaded";

  return "Saved";
};

const main = (): void => {
  /* ── A. The whole mapping, exhaustively ────────────────────────────── */
  section("A. Every (status × persistence) pair");

  check(
    "the status list covers all four members",
    MEDIA_STATUSES.length === 4 &&
      ["saved", "uploaded", "legacy", "failed"].every((member) =>
        MEDIA_STATUSES.includes(member as never)
      ),
    MEDIA_STATUSES.join(", ")
  );
  check(
    "the persistence list covers both members",
    MEDIA_PERSISTENCES.length === 2,
    MEDIA_PERSISTENCES.join(", ")
  );
  check(
    "and the sweep really is the full cross-product",
    MEDIA_STATUSES.length * MEDIA_PERSISTENCES.length === 8,
    `${MEDIA_STATUSES.length} x ${MEDIA_PERSISTENCES.length}`
  );

  for (const status of MEDIA_STATUSES) {
    for (const persistence of MEDIA_PERSISTENCES) {
      const actual = formatStatusLabel(status, persistence);
      const expected = expectedLabel(status, persistence);

      check(
        `${status} + ${persistence} -> ${expected}`,
        actual === expected,
        `got ${JSON.stringify(actual)}`
      );
    }
  }

  check(
    'a failed item is "Failed" whether or not it was persisted',
    formatStatusLabel("failed", "saved") === "Failed" &&
      formatStatusLabel("failed", "pending-save") === "Failed",
    `${formatStatusLabel("failed", "saved")} / ${formatStatusLabel("failed", "pending-save")}`
  );
  check(
    'a legacy URL stays "Legacy URL" even before saving',
    formatStatusLabel("legacy", "pending-save") === "Legacy URL",
    formatStatusLabel("legacy", "pending-save")
  );

  /* ── B. The property the bug violated ──────────────────────────────── */
  section("B. No failure is ever labelled as a success");

  for (const persistence of MEDIA_PERSISTENCES) {
    const label = formatStatusLabel("failed", persistence);

    check(
      `a failed item never reads as a success (${persistence})`,
      !SUCCESS_WORDS.includes(label),
      `got ${JSON.stringify(label)} — this is the P1.6.3 regression`
    );
  }

  /* ── C. The source shape ───────────────────────────────────────────── */
  section("C. The helper is the only definition, and the order is asserted");

  const helper = readSource(HELPER_FILE);
  const component = readSource(COMPONENT_FILE);

  check("the helper exists and is importable", helper.includes("export const formatStatusLabel"));
  check(
    "the helper checks `failed` at all",
    /status === "failed"/.test(helper),
    "the pre-P1.6.3 body never mentioned it"
  );
  check(
    "and checks it BEFORE the persistence branch",
    helper.indexOf('status === "failed"') < helper.indexOf('persistence === "pending-save"'),
    "the bug was an ordering bug; outputs alone would not catch a reorder"
  );
  check(
    "the component imports the shared helper",
    /import \{ formatStatusLabel \} from "@\/lib\/media-status"/.test(component)
  );
  check(
    "the component no longer defines its own copy",
    !/function formatStatusLabel/.test(component),
    "a second definition would silently drift from the tested one"
  );

  /* ── D. Control ────────────────────────────────────────────────────── */
  section("D. Control: the pre-P1.6.3 implementation must fail these rules");

  check(
    'control: the old body labels a persisted failure "Saved" — the bug',
    preFixLabel("failed", "saved") === "Saved",
    `got ${JSON.stringify(preFixLabel("failed", "saved"))}`
  );
  check(
    "control: so it fails the success-word property for exactly the reason claimed",
    SUCCESS_WORDS.includes(preFixLabel("failed", "saved")),
    "if this passed, §B would be measuring nothing"
  );
  check(
    "control: and it cannot satisfy the ordering rule, because it never mentions failed",
    !/status === "failed"/.test(
      ['if (status === "legacy") return "Legacy URL";', 'if (persistence === "pending-save") return "Uploaded";', 'return "Saved";'].join("\n")
    )
  );

  /* ── Result ────────────────────────────────────────────────────────── */
  console.log("\n=== Result ===");

  if (failures.length > 0) {
    console.log(`FAILED (${failures.length}):`);
    for (const failure of failures) {
      console.log(`  - ${failure}`);
    }

    process.exitCode = 1;
    return;
  }

  console.log("Every media status label is correct.");
};

void main();
