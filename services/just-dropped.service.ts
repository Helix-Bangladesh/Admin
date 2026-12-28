import { api } from "@/lib/api";
import type { JustDroppedSettings } from "@/lib/types/just-dropped";

export const justDroppedService = {
    async getSettings(): Promise<JustDroppedSettings> {
        const response = await api.get<{ success: boolean; settings: JustDroppedSettings }>("/admin/just-dropped");
        return response.data.settings;
    },

    async updateSettings(payload: Omit<JustDroppedSettings, "singletonKey">): Promise<JustDroppedSettings> {
        const response = await api.put<{ success: boolean; settings: JustDroppedSettings }>("/admin/just-dropped", payload);
        return response.data.settings;
    },
};
