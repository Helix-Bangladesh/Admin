"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { categoryImageService } from "@/services/category-image.service";
import type { CategoryImage, CategoryImageUpsertInput } from "@/lib/types/category-image";

export const CATEGORY_IMAGES_QUERY_KEY = ["admin-category-images"] as const;

export function useCategoryImages() {
  return useQuery<CategoryImage[], Error>({
    queryKey: CATEGORY_IMAGES_QUERY_KEY,
    queryFn: () => categoryImageService.list(),
  });
}

export function useUpsertCategoryImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CategoryImageUpsertInput) => categoryImageService.upsert(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CATEGORY_IMAGES_QUERY_KEY });
    },
  });
}
