import type {
  ProductMediaPersistence,
  ProductMediaStatus,
} from "@/lib/types/product";

/**
 * P1.6.3 — the media badge label, extracted from `product-image-manager.tsx`.
 *
 * It moved here for one reason: the function had a latent bug that no test could
 * reach while it was a private helper inside a `"use client"` component. A pure
 * module can be imported by `scripts/verify-status-labels.ts` under Node, so the
 * mapping is now asserted exhaustively instead of by inspection.
 *
 * The bug: the old body was
 *
 *     if (status === "legacy") return "Legacy URL";
 *     if (persistence === "pending-save") return "Uploaded";
 *     return "Saved";
 *
 * `ProductMediaStatus` includes `"failed"`, so a failed item that was already
 * persisted fell through to `"Saved"` — the badge said the opposite of what
 * happened. It is unreachable in the current component (committed items are only
 * ever `saved`/`legacy`/`uploaded` today; failures live on the *draft* type), which
 * is exactly why it is worth fixing now rather than after something starts
 * committing a failed item.
 */
export const formatStatusLabel = (
  status: ProductMediaStatus,
  persistence: ProductMediaPersistence,
): string => {
  // `legacy` wins over persistence: a hand-entered URL was never uploaded by this
  // app, so it is not "Uploaded" merely because it has not been saved yet.
  if (status === "legacy") return "Legacy URL";

  // BEFORE the persistence branch, and that order is load-bearing: a failure is
  // the most important thing about the item, so it must not be masked by
  // "Uploaded"/"Saved". `verify-status-labels.ts` asserts the order, not just the
  // outputs, because the bug was an ordering bug.
  if (status === "failed") return "Failed";

  // Not yet persisted to the server — the upload itself succeeded.
  if (persistence === "pending-save") return "Uploaded";

  return "Saved";
};

/**
 * The runtime member lists, kept exhaustive **by the compiler**: adding a member to
 * `ProductMediaStatus` (or `ProductMediaPersistence`) makes the `Record` below fail
 * to type-check, so neither list can silently go stale and leave a status untested.
 */
const STATUS_MEMBERS: Record<ProductMediaStatus, true> = {
  saved: true,
  uploaded: true,
  legacy: true,
  failed: true,
};

const PERSISTENCE_MEMBERS: Record<ProductMediaPersistence, true> = {
  saved: true,
  "pending-save": true,
};

export const MEDIA_STATUSES = Object.keys(STATUS_MEMBERS) as ProductMediaStatus[];
export const MEDIA_PERSISTENCES = Object.keys(
  PERSISTENCE_MEMBERS,
) as ProductMediaPersistence[];
