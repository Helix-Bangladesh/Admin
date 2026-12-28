"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { announcementService } from "@/services/announcement.service";
import type { AnnouncementBarSettings } from "@/lib/types/announcement";

export const ANNOUNCEMENT_BAR_QUERY_KEY = ["admin-announcement-bar"] as const;

export function useAnnouncementBar() {
    return useQuery<AnnouncementBarSettings, Error>({
        queryKey: ANNOUNCEMENT_BAR_QUERY_KEY,
        queryFn: () => announcementService.getSettings(),
    });
}

export function useUpdateAnnouncementBar() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: AnnouncementBarSettings) =>
            announcementService.updateSettings(payload),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ANNOUNCEMENT_BAR_QUERY_KEY });
        },
    });
}
