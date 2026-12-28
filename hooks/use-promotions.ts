"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { promotionService } from "@/services/promotion.service";
import type { CampaignListFilters, CouponListFilters } from "@/lib/types/promotion";

export function useCampaigns(filters: CampaignListFilters) {
  return useQuery({
    queryKey: ["admin-campaigns", filters],
    queryFn: () => promotionService.getCampaigns(filters),
    placeholderData: keepPreviousData,
  });
}

export function useCampaign(id: string) {
  return useQuery({
    queryKey: ["admin-campaign", id],
    queryFn: () => promotionService.getCampaign(id),
    enabled: Boolean(id),
  });
}

export function useCoupons(filters: CouponListFilters) {
  return useQuery({
    queryKey: ["admin-coupons", filters],
    queryFn: () => promotionService.getCoupons(filters),
    placeholderData: keepPreviousData,
  });
}

export function useCoupon(id: string) {
  return useQuery({
    queryKey: ["admin-coupon", id],
    queryFn: () => promotionService.getCoupon(id),
    enabled: Boolean(id),
  });
}
