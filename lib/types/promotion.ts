export type CampaignType =
  | "automatic_discount"
  | "coupon_discount"
  | "announcement"
  | "free_delivery"
  | "free_gift";
export type CampaignStatus = "draft" | "published" | "paused";
export type RuntimeCampaignStatus = "draft" | "scheduled" | "active" | "ended" | "paused";
export type DiscountType = "percentage" | "fixed";
export type AppliesTo = "all" | "products" | "categories";
export type PopupActionType = "none" | "link" | "coupon" | "coupon_link";

export type Coupon = {
  id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minimumOrderValue?: number;
  maximumDiscount?: number;
  appliesTo: AppliesTo;
  productIds?: string[];
  categories?: string[];
  startDate: string;
  expiryDate: string;
  totalUsageLimit?: number;
  perCustomerUsageLimit?: number;
  isActive: boolean;
  usageCount: number;
  stats?: {
    totalUses: number;
    totalDiscountGiven: number;
    uniqueCustomers: number;
    remainingUses: number | null;
  };
  createdAt?: string;
  updatedAt?: string;
};

export type Campaign = {
  id: string;
  name: string;
  internalDescription?: string;
  campaignType: CampaignType;
  status: CampaignStatus;
  runtimeStatus?: RuntimeCampaignStatus;
  priority?: number;
  floatingTab: {
    enabled: boolean;
    title: string;
    subtitle?: string;
  };
  popup: {
    enabled: boolean;
    posterUrl?: string;
    posterFileId?: string;
    posterAlt?: string;
    actionType: PopupActionType;
    ctaLabel?: string;
    ctaUrl?: string;
    couponId?: string;
  };
  discount?: {
    type: DiscountType;
    value: number;
    minimumOrderValue?: number;
    maximumDiscount?: number;
  };
  eligibility: {
    appliesTo: AppliesTo;
    productIds?: string[];
    categories?: string[];
  };
  usageLimits?: {
    totalUsageLimit?: number;
    perCustomerUsageLimit?: number;
  };
  schedule: {
    startDate: string;
    endDate: string;
  };
  createdAt?: string;
  updatedAt?: string;
};

export type CampaignListFilters = {
  search?: string;
  type?: string;
  status?: string;
  runtimeStatus?: string;
  sort?: "newest" | "startDate";
  page: number;
  limit: number;
};

export type CouponListFilters = {
  search?: string;
  active?: string;
  page: number;
  limit: number;
};

export type CampaignsResponse = {
  success: boolean;
  campaigns: Campaign[];
  page: number;
  limit: number;
  totalPages: number;
  count: number;
};

export type CouponsResponse = {
  success: boolean;
  coupons: Coupon[];
  page: number;
  limit: number;
  totalPages: number;
  count: number;
};
