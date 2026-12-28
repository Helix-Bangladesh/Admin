"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { crossSellService } from "@/services/cross-sell.service";
import type { CrossSellSettings } from "@/lib/types/cross-sell";

export const CROSS_SELL_SETTINGS_QUERY_KEY = ["admin-cross-sell-settings"] as const;

export function useCrossSellSettings() {
  return useQuery<CrossSellSettings, Error>({
    queryKey: CROSS_SELL_SETTINGS_QUERY_KEY,
    queryFn: () => crossSellService.getSettings(),
  });
}

export function useUpdateCrossSellSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CrossSellSettings) => crossSellService.updateSettings(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CROSS_SELL_SETTINGS_QUERY_KEY });
    },
  });
}
