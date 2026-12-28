"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { shippingService } from "@/services/shipping.service";
import type { ShippingSettings } from "@/lib/types/shipping";

export const SHIPPING_SETTINGS_QUERY_KEY = ["admin-shipping-settings"] as const;

export function useShippingSettings() {
  return useQuery<ShippingSettings, Error>({
    queryKey: SHIPPING_SETTINGS_QUERY_KEY,
    queryFn: () => shippingService.getSettings(),
  });
}

export function useUpdateShippingSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ShippingSettings) => shippingService.updateSettings(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SHIPPING_SETTINGS_QUERY_KEY });
    },
  });
}

