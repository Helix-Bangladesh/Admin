"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { productService } from "@/services/product.service";
import type { ProductListFilters, ProductsResponse } from "@/lib/types/product";

export function useProducts(filters: ProductListFilters) {
  return useQuery<ProductsResponse, Error>({
    queryKey: [
      "admin-products",
      filters.search ?? "",
      filters.category ?? "",
      filters.inStock ? "in-stock" : "all",
      filters.page,
      filters.limit,
    ],
    queryFn: () => productService.getProducts(filters),
    placeholderData: keepPreviousData,
    // React Query's default is 3 retries with exponential backoff, which turns one
    // failing refetch into ~7s. These admin queries run after saves, so a single
    // retry is enough to hide a blip without stalling the UI.
    retry: 1,
  });
}

export function useProduct(idOrSlug: string) {
  return useQuery({
    queryKey: ["admin-product", idOrSlug],
    queryFn: () => productService.getProduct(idOrSlug),
    enabled: Boolean(idOrSlug),
    retry: 1,
  });
}
