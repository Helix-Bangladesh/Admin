"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { brandService } from "@/services/brand.service";
import type { Brand, BrandInput, BrandUpdateInput } from "@/lib/types/brand";

/**
 * Brand reads and mutations.
 *
 * Follows the mega-menu trio's shape — one exported query key, `useQuery` with no
 * `staleTime` (the admin's default is fine for a list edited by one person at a
 * time), `useMutation` whose `onSuccess` awaits invalidation — plus the two
 * optimistic paths the brand page needs to stay responsive.
 */

export const BRANDS_QUERY_KEY = ["admin-brands"] as const;

export function useBrands() {
  return useQuery<Brand[], Error>({
    queryKey: BRANDS_QUERY_KEY,
    queryFn: () => brandService.list(),
  });
}

/** One brand, for the edit page. Disabled while the id is still unknown. */
export function useBrand(id: string | undefined) {
  return useQuery<Brand, Error>({
    queryKey: ["admin-brand", id ?? ""],
    queryFn: () => brandService.get(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateBrand() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: BrandInput) => brandService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: BRANDS_QUERY_KEY });
    },
  });
}

/**
 * Partial update. Used by the form, and by the three inline checkboxes on the
 * list page — which is why it takes a full payload rather than a single field.
 *
 * OPTIMISTIC, deliberately: a checkbox that stays put until the round trip
 * finishes reads as broken, and the patch is a single known field. The cached row
 * is patched on mutate, restored on error, and reconciled on settle. (The slice's
 * brief said optimism was needed "only for reorder"; this is the one place I went
 * further, and the reason is above.)
 */
export function useUpdateBrand() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: BrandUpdateInput }) =>
      brandService.update(id, payload),

    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: BRANDS_QUERY_KEY });
      const previous = queryClient.getQueryData<Brand[]>(BRANDS_QUERY_KEY);

      if (previous) {
        queryClient.setQueryData<Brand[]>(
          BRANDS_QUERY_KEY,
          previous.map((brand) => (brand.id === id ? { ...brand, ...payload } : brand)),
        );
      }

      return { previous };
    },

    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(BRANDS_QUERY_KEY, context.previous);
      }
    },

    onSettled: async (_data, _error, variables) => {
      await queryClient.invalidateQueries({ queryKey: BRANDS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["admin-brand", variables.id] });
    },
  });
}

export function useDeleteBrand() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => brandService.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: BRANDS_QUERY_KEY });
    },
  });
}

/**
 * Bulk delete: one `DELETE /admin/brands/:id` per id, then a single invalidation.
 *
 * There is no bulk endpoint, and this is not a workaround for a missing one. Each
 * delete writes its own activity entry naming the brand and carrying its `before`
 * snapshot (`recordActivity` in `brand.controller.ts`), so fanning out preserves the
 * audit trail exactly as the single-row delete defines it. A bulk endpoint would
 * either repeat this loop server-side or collapse N brands into one log line and
 * lose the per-brand snapshot.
 *
 * The collection is a few dozen curated rows, which is why N parallel requests are
 * acceptable here and why there is no concurrency limiter: the whole list is
 * already on screen and the admin can see the consequence of each one.
 *
 * `allSettled`, not `all`. Every request is already in flight by the time one can
 * fail, so `all` would surface the first rejection and discard the rest — including
 * the ones that SUCCEEDED. The caller needs "4 deleted, 1 failed", otherwise it
 * reports a failure for rows that are actually gone.
 *
 * Deliberately not optimistic, unlike the toggles and reorder: a partial failure
 * would mean re-inserting only some rows into the cache, and the confirm dialog is
 * already showing a spinner.
 */
export function useBulkDeleteBrands() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      ids: string[],
    ): Promise<{ deletedIds: string[]; failedIds: string[] }> => {
      const results = await Promise.allSettled(ids.map((id) => brandService.remove(id)));

      const deletedIds: string[] = [];
      const failedIds: string[] = [];

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          deletedIds.push(ids[index]);
        } else {
          failedIds.push(ids[index]);
        }
      });

      return { deletedIds, failedIds };
    },

    // Resolves even when every request failed — the summary says what happened, and
    // `isError` is reserved for the mutation itself throwing (a bug, not a 4xx).
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: BRANDS_QUERY_KEY });
    },
  });
}

/**
 * Reorder. The variable is the whole list of ids in their new order, and the
 * `order` values are derived here (index-based) so no caller can send a payload
 * whose numbers disagree with what the list shows.
 *
 * Optimistic because the arrow buttons have to feel instant: the cached array is
 * reordered before the request leaves, restored on error. Note the server
 * response is not used to derive the new order — the caller's array already is
 * the new order, and `onSettled` reconciles.
 */
export function useReorderBrands() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      brandService.reorder(orderedIds.map((id, index) => ({ id, order: index }))),

    onMutate: async (orderedIds) => {
      await queryClient.cancelQueries({ queryKey: BRANDS_QUERY_KEY });
      const previous = queryClient.getQueryData<Brand[]>(BRANDS_QUERY_KEY);

      if (previous) {
        const byId = new Map(previous.map((brand) => [brand.id, brand]));
        const next = orderedIds.flatMap((id, index) => {
          const brand = byId.get(id);

          return brand ? [{ ...brand, order: index }] : [];
        });

        queryClient.setQueryData<Brand[]>(BRANDS_QUERY_KEY, next);
      }

      return { previous };
    },

    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(BRANDS_QUERY_KEY, context.previous);
      }
    },

    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: BRANDS_QUERY_KEY });
    },
  });
}
