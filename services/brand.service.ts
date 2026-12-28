import { api } from "@/lib/api";
import type { Brand, BrandInput, BrandReorderEntry, BrandUpdateInput } from "@/lib/types/brand";

/**
 * The admin brand endpoints.
 *
 * Same shape as the mega-menu service: an object literal over the shared `api`
 * instance, unwrapping the response envelope so callers deal in `Brand`, not in
 * `{ success, brand }`.
 *
 * `reorder` sends a **bare array** — `[{ id, order }, …]` — which is what the
 * backend validates. It is not wrapped in an object, so it must not be reshaped
 * here on the way out.
 */
export const brandService = {
  async list(): Promise<Brand[]> {
    const response = await api.get<{ success: boolean; brands: Brand[] }>("/admin/brands");

    return response.data.brands;
  },

  async get(id: string): Promise<Brand> {
    const response = await api.get<{ success: boolean; brand: Brand }>(`/admin/brands/${id}`);

    return response.data.brand;
  },

  async create(payload: BrandInput): Promise<Brand> {
    const response = await api.post<{ success: boolean; brand: Brand }>("/admin/brands", payload);

    return response.data.brand;
  },

  async update(id: string, payload: BrandUpdateInput): Promise<Brand> {
    const response = await api.patch<{ success: boolean; brand: Brand }>(
      `/admin/brands/${id}`,
      payload,
    );

    return response.data.brand;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/admin/brands/${id}`);
  },

  /**
   * Bulk reorder in one request. Returns how many rows the API matched, which is
   * what the list uses to detect a stale drag-free move: a 404 means an id in the
   * payload no longer exists.
   */
  async reorder(entries: BrandReorderEntry[]): Promise<number> {
    const response = await api.patch<{ success: boolean; updated: number }>(
      "/admin/brands/reorder",
      entries,
    );

    return response.data.updated;
  },
};
