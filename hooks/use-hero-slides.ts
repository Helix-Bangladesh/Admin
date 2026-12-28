"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { heroSlideService } from "@/services/hero-slide.service";
import type {
  HeroSlide,
  HeroSlideInput,
  HeroSlideUpdateInput,
} from "@/lib/types/hero-slide";

/**
 * Hero-slide reads and mutations.
 *
 * Follows the brand trio's shape — one exported query key, `useQuery` with the
 * admin default `staleTime`, mutations that await invalidation — plus the two
 * optimistic paths the list needs to stay responsive: the active toggle and the
 * up/down reorder.
 */

export const HERO_SLIDES_QUERY_KEY = ["admin-hero-slides"] as const;

export function useHeroSlides() {
  return useQuery<HeroSlide[], Error>({
    queryKey: HERO_SLIDES_QUERY_KEY,
    queryFn: () => heroSlideService.list(),
  });
}

export function useCreateHeroSlide() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: HeroSlideInput) => heroSlideService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HERO_SLIDES_QUERY_KEY });
    },
  });
}

/**
 * Partial update — used by the edit form and by the row's active toggle.
 *
 * OPTIMISTIC because a switch that stays put until the round trip finishes reads
 * as broken, and the patch is one known field.
 */
export function useUpdateHeroSlide() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: HeroSlideUpdateInput }) =>
      heroSlideService.update(id, payload),

    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: HERO_SLIDES_QUERY_KEY });
      const previous = queryClient.getQueryData<HeroSlide[]>(HERO_SLIDES_QUERY_KEY);

      if (previous) {
        queryClient.setQueryData<HeroSlide[]>(
          HERO_SLIDES_QUERY_KEY,
          previous.map((slide) => (slide.id === id ? { ...slide, ...payload } : slide)),
        );
      }

      return { previous };
    },

    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(HERO_SLIDES_QUERY_KEY, context.previous);
      }
    },

    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: HERO_SLIDES_QUERY_KEY });
    },
  });
}

export function useDeleteHeroSlide() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => heroSlideService.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HERO_SLIDES_QUERY_KEY });
    },
  });
}

/**
 * Reorder by position.
 *
 * Writes the optimistic order into the cache immediately so the rows move under
 * the pointer, then sends every id with its new index as `order` — one request,
 * and no dependence on the previous values having been contiguous.
 */
export function useReorderHeroSlides() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slides: HeroSlide[]) =>
      heroSlideService.reorder(slides.map((slide, index) => ({ id: slide.id, order: index }))),

    onMutate: async (slides) => {
      await queryClient.cancelQueries({ queryKey: HERO_SLIDES_QUERY_KEY });
      const previous = queryClient.getQueryData<HeroSlide[]>(HERO_SLIDES_QUERY_KEY);

      queryClient.setQueryData<HeroSlide[]>(
        HERO_SLIDES_QUERY_KEY,
        slides.map((slide, index) => ({ ...slide, order: index })),
      );

      return { previous };
    },

    onError: (_error, _slides, context) => {
      if (context?.previous) {
        queryClient.setQueryData(HERO_SLIDES_QUERY_KEY, context.previous);
      }
    },

    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: HERO_SLIDES_QUERY_KEY });
    },
  });
}
