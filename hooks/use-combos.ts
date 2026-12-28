"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { comboService } from "@/services/combo.service";
import type { ComboListFilters, CombosResponse } from "@/lib/types/combo";

export function useCombos(filters: ComboListFilters) {
  return useQuery<CombosResponse, Error>({
    queryKey: [
      "admin-combos",
      filters.search ?? "",
      filters.sort ?? "",
      filters.page,
      filters.limit,
    ],
    queryFn: () => comboService.getCombos(filters),
    placeholderData: keepPreviousData,
  });
}

export function useCombo(idOrSlug: string) {
  return useQuery({
    queryKey: ["admin-combo", idOrSlug],
    queryFn: () => comboService.getCombo(idOrSlug),
    enabled: Boolean(idOrSlug),
  });
}
