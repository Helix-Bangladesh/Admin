import { api } from "@/lib/api";
import type {
  Combo,
  ComboDeleteResponse,
  ComboListFilters,
  ComboMutationPayload,
  ComboUpdatePayload,
  ComboResponse,
  CombosResponse,
} from "@/lib/types/combo";

function buildParams(filters: ComboListFilters) {
  const params: Record<string, string> = {
    page: String(filters.page),
    limit: String(filters.limit),
  };

  if (filters.search) params.search = filters.search;
  if (filters.sort) params.sort = filters.sort;

  return params;
}

export const comboService = {
  async getCombos(filters: ComboListFilters): Promise<CombosResponse> {
    const response = await api.get<CombosResponse>("/combos", {
      params: buildParams(filters),
    });
    return response.data;
  },

  async getCombo(idOrSlug: string): Promise<Combo> {
    const response = await api.get<ComboResponse>(`/combos/${idOrSlug}`);
    return response.data.combo;
  },

  async createCombo(payload: ComboMutationPayload): Promise<Combo> {
    const response = await api.post<ComboResponse>("/combos", payload);
    return response.data.combo;
  },

  async updateCombo(id: string, payload: ComboUpdatePayload): Promise<Combo> {
    const response = await api.put<ComboResponse>(`/combos/${id}`, payload);
    return response.data.combo;
  },

  async deleteCombo(id: string): Promise<string> {
    const response = await api.delete<ComboDeleteResponse>(`/combos/${id}`);
    return response.data.message ?? "Combo deleted successfully";
  },
};
