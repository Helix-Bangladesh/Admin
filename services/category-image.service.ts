import { api } from "@/lib/api";
import type { CategoryImage, CategoryImageUpsertInput } from "@/lib/types/category-image";

export const categoryImageService = {
  async list(): Promise<CategoryImage[]> {
    const response = await api.get<{ success: boolean; images: CategoryImage[] }>(
      "/admin/category-images",
    );

    return response.data.images;
  },

  async upsert(payload: CategoryImageUpsertInput): Promise<CategoryImage> {
    const response = await api.post<{ success: boolean; image: CategoryImage }>(
      "/admin/category-images",
      payload,
    );

    return response.data.image;
  },
};
