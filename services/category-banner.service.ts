import { api } from "@/lib/api";
import type {
  CategoryBanner,
  CategoryBannerInput,
  CategoryBannerUpdateInput,
} from "@/lib/types/category-banner";

export const categoryBannerService = {
  async list(): Promise<CategoryBanner[]> {
    const response = await api.get<{ success: boolean; banners: CategoryBanner[] }>(
      "/admin/category-banners",
    );

    return response.data.banners;
  },

  async create(payload: CategoryBannerInput): Promise<CategoryBanner> {
    const response = await api.post<{ success: boolean; banner: CategoryBanner }>(
      "/admin/category-banners",
      payload,
    );

    return response.data.banner;
  },

  async update(id: string, payload: CategoryBannerUpdateInput): Promise<CategoryBanner> {
    const response = await api.patch<{ success: boolean; banner: CategoryBanner }>(
      `/admin/category-banners/${id}`,
      payload,
    );

    return response.data.banner;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/admin/category-banners/${id}`);
  },
};
