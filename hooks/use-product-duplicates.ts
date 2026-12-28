"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { productService } from "@/services/product.service";
import type { ProductDuplicateResponse } from "@/lib/types/product";

const DEBOUNCE_MS = 450;
/** Titles shorter than this are noise ("Co", "Sn") — skip the request. */
const MIN_TITLE_LENGTH = 3;

/**
 * Debounced duplicate lookup for the product title field.
 *
 * The debounce lives here (not in React Query) so every keystroke does not spawn
 * a request that `enabled` then cancels; the query only starts after the admin
 * pauses. `excludeId` keeps an edited product from matching itself.
 */
export function useProductDuplicates(title: string, excludeId?: string | null) {
  const [debouncedTitle, setDebouncedTitle] = useState("");

  useEffect(() => {
    const trimmed = title.trim();
    // Short input settles immediately (and disables the query via `enabled`);
    // otherwise the debounce is the only reason a state update happens, inside
    // the timeout callback rather than synchronously in the effect body.
    const delay = trimmed.length >= MIN_TITLE_LENGTH ? DEBOUNCE_MS : 0;
    const timer = window.setTimeout(() => setDebouncedTitle(trimmed), delay);
    return () => window.clearTimeout(timer);
  }, [title]);

  return useQuery<ProductDuplicateResponse, Error>({
    queryKey: ["admin-product-duplicates", debouncedTitle, excludeId ?? null],
    queryFn: () => productService.checkDuplicateTitle(debouncedTitle, excludeId ?? undefined),
    enabled: debouncedTitle.length >= MIN_TITLE_LENGTH,
    // A stale list is worse than a fresh one here, and the check is cheap.
    staleTime: 15_000,
    retry: 1,
  });
}
