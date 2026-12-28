import { api } from "@/lib/api";
import type { MegaMenuSettings } from "@/lib/types/mega-menu";

export const megaMenuService = {
  async getSettings(): Promise<MegaMenuSettings> {
    const response = await api.get<{ success: boolean; settings: MegaMenuSettings }>(
      "/admin/mega-menu",
    );
    return response.data.settings;
  },

  async updateSettings(payload: MegaMenuSettings): Promise<MegaMenuSettings> {
    const response = await api.put<{ success: boolean; settings: MegaMenuSettings }>(
      "/admin/mega-menu",
      payload,
    );
    return response.data.settings;
  },
};
