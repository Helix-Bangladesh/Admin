import { api } from "@/lib/api";
import type {
  HomePromiseBarSettings,
  HomePromiseBarUpdateInput,
} from "@/lib/types/home-promise-bar";

export const homePromiseBarService = {
  async getSettings(): Promise<HomePromiseBarSettings> {
    const response = await api.get<{ success: boolean; settings: HomePromiseBarSettings }>(
      "/admin/home-promise-bar",
    );
    return response.data.settings;
  },

  async updateSettings(payload: HomePromiseBarUpdateInput): Promise<HomePromiseBarSettings> {
    const response = await api.put<{ success: boolean; settings: HomePromiseBarSettings }>(
      "/admin/home-promise-bar",
      payload,
    );
    return response.data.settings;
  },
};
