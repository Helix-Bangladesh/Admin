"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { homePromiseBarService } from "@/services/home-promise-bar.service";
import type {
  HomePromiseBarSettings,
  HomePromiseBarUpdateInput,
} from "@/lib/types/home-promise-bar";

export const HOME_PROMISE_BAR_QUERY_KEY = ["admin-home-promise-bar"] as const;

export function useHomePromiseBar() {
  return useQuery<HomePromiseBarSettings, Error>({
    queryKey: HOME_PROMISE_BAR_QUERY_KEY,
    queryFn: () => homePromiseBarService.getSettings(),
  });
}

export function useUpdateHomePromiseBar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: HomePromiseBarUpdateInput) =>
      homePromiseBarService.updateSettings(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HOME_PROMISE_BAR_QUERY_KEY });
    },
  });
}
