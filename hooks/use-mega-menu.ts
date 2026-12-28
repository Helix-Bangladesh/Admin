"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { megaMenuService } from "@/services/mega-menu.service";
import type { MegaMenuSettings } from "@/lib/types/mega-menu";

export const MEGA_MENU_QUERY_KEY = ["admin-mega-menu"] as const;

export function useMegaMenu() {
  return useQuery<MegaMenuSettings, Error>({
    queryKey: MEGA_MENU_QUERY_KEY,
    queryFn: () => megaMenuService.getSettings(),
  });
}

export function useUpdateMegaMenu() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: MegaMenuSettings) => megaMenuService.updateSettings(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MEGA_MENU_QUERY_KEY });
    },
  });
}
