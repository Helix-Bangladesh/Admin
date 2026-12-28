"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { categoryBannerService } from "@/services/category-banner.service";
import type {
  CategoryBanner,
  CategoryBannerInput,
  CategoryBannerUpdateInput,
} from "@/lib/types/category-banner";

export const CATEGORY_BANNERS_QUERY_KEY = ["admin-category-banners"] as const;

export function useCategoryBanners() {
  return useQuery<CategoryBanner[], Error>({
    queryKey: CATEGORY_BANNERS_QUERY_KEY,
    queryFn: () => categoryBannerService.list(),
  });
}

export function useCreateCategoryBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CategoryBannerInput) => categoryBannerService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATEGORY_BANNERS_QUERY_KEY });
    },
  });
}

export function useUpdateCategoryBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CategoryBannerUpdateInput }) =>
      categoryBannerService.update(id, payload),

    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: CATEGORY_BANNERS_QUERY_KEY });
      const previous = queryClient.getQueryData<CategoryBanner[]>(CATEGORY_BANNERS_QUERY_KEY);

      if (previous) {
        queryClient.setQueryData<CategoryBanner[]>(
          CATEGORY_BANNERS_QUERY_KEY,
          previous.map((banner) => (banner.id === id ? { ...banner, ...payload } : banner)),
        );
      }

      return { previous };
    },

    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(CATEGORY_BANNERS_QUERY_KEY, context.previous);
      }
    },

    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: CATEGORY_BANNERS_QUERY_KEY });
    },
  });
}

export function useDeleteCategoryBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => categoryBannerService.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATEGORY_BANNERS_QUERY_KEY });
    },
  });
}
