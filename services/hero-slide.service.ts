import { api } from "@/lib/api";
import type {
  HeroSlide,
  HeroSlideInput,
  HeroSlideReorderEntry,
  HeroSlideUpdateInput,
} from "@/lib/types/hero-slide";

/**
 * The admin hero-slide endpoints.
 *
 * Same shape as the brand service: an object literal over the shared `api`
 * instance, unwrapping the response envelope so callers deal in `HeroSlide`.
 *
 * `reorder` sends a **bare array** — `[{ id, order }, …]` — which is what the
 * backend validates, so it must not be reshaped here.
 */
export const heroSlideService = {
  async list(): Promise<HeroSlide[]> {
    const response = await api.get<{ success: boolean; slides: HeroSlide[] }>("/admin/hero-slides");

    return response.data.slides;
  },

  async create(payload: HeroSlideInput): Promise<HeroSlide> {
    const response = await api.post<{ success: boolean; slide: HeroSlide }>(
      "/admin/hero-slides",
      payload,
    );

    return response.data.slide;
  },

  async update(id: string, payload: HeroSlideUpdateInput): Promise<HeroSlide> {
    const response = await api.patch<{ success: boolean; slide: HeroSlide }>(
      `/admin/hero-slides/${id}`,
      payload,
    );

    return response.data.slide;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/admin/hero-slides/${id}`);
  },

  /** Bulk reorder in one request. Returns how many rows the API matched. */
  async reorder(entries: HeroSlideReorderEntry[]): Promise<number> {
    const response = await api.patch<{ success: boolean; updated: number }>(
      "/admin/hero-slides/reorder",
      entries,
    );

    return response.data.updated;
  },
};
