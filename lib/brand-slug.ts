/**
 * The backend's slug rule, mirrored for display.
 *
 * A brand's slug is not editable in this admin, so the form shows what the API
 * will produce instead of inviting a value. Showing it means reproducing the
 * server's algorithm exactly: a preview that disagrees with the stored value is
 * worse than no preview at all, because it teaches the admin to expect something
 * that never happens.
 *
 * This is a faithful copy of `backend/src/utils/slugify.ts`:
 *
 *     text.toLowerCase().trim()
 *         .replace(/[^\w\s-]/g, '')   // keep word chars, whitespace and dashes
 *         .replace(/[\s_-]+/g, '-')   // any run of space/underscore/dash -> one dash
 *         .replace(/^-+|-+$/g, '')    // no leading or trailing dash
 *
 * It is deliberately NOT `slugify()` from `lib/utils.ts`, and must not be
 * replaced by it. That one folds diacritics and turns every run of
 * non-alphanumerics into a dash, so it DISAGREES with the server on punctuation:
 * it renders "I'm From" as `i-m-from`, while the server stores `im-from` (the
 * apostrophe is dropped, not converted). `lib/utils.ts` is left as it is because
 * the product and combo forms already depend on its behaviour.
 *
 * Verified against the backend implementation over the 33 seeded names plus
 * punctuation, accent, casing and whitespace cases, all of which agree. If the
 * backend's rule ever changes, this has to change with it.
 */
export function brandSlugFromName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
