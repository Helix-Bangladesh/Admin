import { api } from "@/lib/api";
import type {
  Campaign,
  CampaignListFilters,
  CampaignsResponse,
  Coupon,
  CouponListFilters,
  CouponsResponse,
} from "@/lib/types/promotion";

function cleanParams(filters: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(filters)
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([key, value]) => [key, String(value)]),
  );
}

export const promotionService = {
  async getCampaigns(filters: CampaignListFilters): Promise<CampaignsResponse> {
    const response = await api.get<CampaignsResponse>("/admin/campaigns", {
      params: cleanParams(filters),
    });
    return response.data;
  },

  async getCampaign(id: string): Promise<Campaign> {
    const response = await api.get<{ success: boolean; campaign: Campaign }>(`/admin/campaigns/${id}`);
    return response.data.campaign;
  },

  async createCampaign(payload: Partial<Campaign>): Promise<Campaign> {
    const response = await api.post<{ success: boolean; campaign: Campaign }>("/admin/campaigns", payload);
    return response.data.campaign;
  },

  async updateCampaign(id: string, payload: Partial<Campaign>): Promise<Campaign> {
    const response = await api.put<{ success: boolean; campaign: Campaign }>(`/admin/campaigns/${id}`, payload);
    return response.data.campaign;
  },

  async deleteCampaign(id: string): Promise<string> {
    const response = await api.delete<{ success: boolean; message?: string }>(`/admin/campaigns/${id}`);
    return response.data.message ?? "Campaign deleted successfully";
  },

  async getCoupons(filters: CouponListFilters): Promise<CouponsResponse> {
    const response = await api.get<CouponsResponse>("/admin/coupons", {
      params: cleanParams(filters),
    });
    return response.data;
  },

  async getCoupon(id: string): Promise<Coupon> {
    const response = await api.get<{ success: boolean; coupon: Coupon }>(`/admin/coupons/${id}`);
    return response.data.coupon;
  },

  async createCoupon(payload: Partial<Coupon>): Promise<Coupon> {
    const response = await api.post<{ success: boolean; coupon: Coupon }>("/admin/coupons", payload);
    return response.data.coupon;
  },

  async updateCoupon(id: string, payload: Partial<Coupon>): Promise<Coupon> {
    const response = await api.put<{ success: boolean; coupon: Coupon }>(`/admin/coupons/${id}`, payload);
    return response.data.coupon;
  },

  async deleteCoupon(id: string): Promise<string> {
    const response = await api.delete<{ success: boolean; message?: string }>(`/admin/coupons/${id}`);
    return response.data.message ?? "Coupon deleted successfully";
  },
};
