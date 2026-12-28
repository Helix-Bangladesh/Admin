"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { justDroppedService } from "@/services/just-dropped.service";
import type { JustDroppedSettings } from "@/lib/types/just-dropped";

export const JUST_DROPPED_QUERY_KEY = ["admin-just-dropped"] as const;

export function useJustDropped() {
    return useQuery<JustDroppedSettings, Error>({
        queryKey: JUST_DROPPED_QUERY_KEY,
        queryFn: () => justDroppedService.getSettings(),
    });
}

export function useUpdateJustDropped() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: Omit<JustDroppedSettings, "singletonKey">) => justDroppedService.updateSettings(payload),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: JUST_DROPPED_QUERY_KEY });
        },
    });
}
