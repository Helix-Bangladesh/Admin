import { api } from "@/lib/api";
import type { AnnouncementBarSettings } from "@/lib/types/announcement";

export const announcementService = {
    async getSettings(): Promise<AnnouncementBarSettings> {
        const response = await api.get<{ success: boolean; settings: AnnouncementBarSettings }>(
            "/admin/announcement",
        );
        return response.data.settings;
    },

    async updateSettings(payload: AnnouncementBarSettings): Promise<AnnouncementBarSettings> {
        const response = await api.put<{ success: boolean; settings: AnnouncementBarSettings }>(
            "/admin/announcement",
            payload,
        );
        return response.data.settings;
    },
};
