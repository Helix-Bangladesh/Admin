import { api } from "@/lib/api";
import type { Category, CategoryInput, CategoryUpdateInput } from "@/lib/types/category";

export const categoryService = {
  async list(): Promise<Category[]> {
    const response = await api.get<{ success: boolean; categories: Category[] }>("/admin/categories");

    return response.data.categories;
  },

  async create(payload: CategoryInput): Promise<Category> {
    const response = await api.post<{ success: boolean; category: Category }>(
      "/admin/categories",
      payload,
    );

    return response.data.category;
  },

  async update(id: string, payload: CategoryUpdateInput): Promise<Category> {
    const response = await api.patch<{ success: boolean; category: Category }>(
      `/admin/categories/${id}`,
      payload,
    );

    return response.data.category;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/admin/categories/${id}`);
  },
};
