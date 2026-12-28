import type { ProductMediaAsset, ProductMediaFormItem } from "./product";

export type Combo = {
  id: string;
  slug?: string;
  title?: string;
  name?: string;
  badge?: string;
  description?: string;
  price: number;
  compareAtPrice?: number;
  savings?: number;
  includedItems?: string[];
  routineTag?: string;
  category?: string;
  brand?: string;
  images: string[];
  media?: ProductMediaAsset[];
  hoverImage?: string;
  size?: string;
  volume?: string;
  concerns?: string[];
  stock: number;
  rating?: number;
  numReviews?: number;
  reviewCount?: number;
  tag?: string | null;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type ComboFormValues = {
  title: string;
  slug: string;
  description: string;
  badge: string;
  routineTag: string;
  price: string;
  compareAtPrice: string;
  savings: string;
  includedItems: string;
  stock: string;
  size: string;
  volume: string;
  concerns: string;
  isBestSeller: boolean;
  isNewArrival: boolean;
  media: ProductMediaFormItem[];
  hoverImage: string;
};

export type ComboFormErrors = Partial<Record<keyof ComboFormValues | "media", string>>;

export type ComboMutationPayload = {
  title: string;
  slug?: string;
  description: string;
  badge?: string;
  routineTag?: string;
  price: number;
  compareAtPrice?: number;
  includedItems: string[];
  images: string[];
  media?: ProductMediaAsset[];
  hoverImage?: string;
  size?: string;
  volume?: string;
  concerns?: string[];
  isBestSeller: boolean;
  isNewArrival: boolean;
  stock: number;
};

export type ComboUpdatePayload = Partial<ComboMutationPayload>;

export type ComboResponse = {
  success: boolean;
  combo: Combo;
};

export type ComboDeleteResponse = {
  success: boolean;
  message?: string;
};

export type CombosResponse = {
  success: boolean;
  count: number;
  page: number;
  limit: number;
  totalPages: number;
  combos: Combo[];
};

export type ComboListFilters = {
  search?: string;
  sort?: "newest" | "price-asc" | "price-desc" | "popularity";
  page: number;
  limit: number;
};
