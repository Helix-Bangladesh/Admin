export type ProductMediaPersistence = "saved" | "pending-save";

export type ProductMediaStatus = "saved" | "uploaded" | "legacy" | "failed";

export type ProductMediaAsset = {
  provider: "imagekit";
  fileId?: string | null;
  url: string;
  name?: string;
  width?: number;
  height?: number;
  size?: number;
  mimeType?: string;
  alt?: string;
  sortOrder?: number;
};

export type ProductKeyIngredient = {
  name: string;
};

export type ProductVariantOption = {
  label: string;
  volume?: string;
  sku?: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  image?: string;
  images?: string[];
};

export type ProductVariantFormRow = {
  label: string;
  sku: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  image: string;
  images: string[];
};

export type ProductHighlight = {
  mobileImage: string;
  desktopImage: string;
};

export type ProductHighlightFormRow = ProductHighlight;

export type ProductMediaFormItem = ProductMediaAsset & {
  id: string;
  status: ProductMediaStatus;
  persistence: ProductMediaPersistence;
};

export type Product = {
  id: string;
  slug?: string;
  title?: string;
  name?: string;
  /** Card name. Optional: empty means the storefront falls back to the title. */
  shortName?: string;
  brand: string;
  category: string;
  description?: string;
  /** Specifications, one per line. Shown under "Product Specifications" on the product page. */
  ingredients?: string;
  howToUse?: string;
  keyIngredients?: ProductKeyIngredient[];
  highlights?: ProductHighlight[];
  price: number;
  salePrice?: number;
  compareAtPrice?: number;
  sizeOptions?: ProductVariantOption[];
  images: string[];
  media?: ProductMediaAsset[];
  hoverImage?: string;
  stock: number;
  lowStockThreshold?: number | null;
  availabilityMode?: "in_stock" | "pre_order";
  preOrder?: {
    expectedArrivalDate?: string;
    quantityLimit?: number;
    customerMessage?: string;
    status?: "accepting" | "closed" | "arrived";
    reservedQuantity?: number;
    remainingQuantity?: number;
  };
  badge?: string;
  volume?: string;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  isPopularPick?: boolean;
  rating?: number;
  numReviews?: number;
  reviewCount?: number;
  createdAt?: string;
  updatedAt?: string;
  crossSellRecommendations?: ProductCrossSellRecommendation[];
};

export type ProductCrossSellRecommendation = {
  productId:
    | string
    | {
        id?: string;
        _id?: string;
        title?: string;
        name?: string;
        images?: string[];
      };
  priority: number;
  enabled: boolean;
};

export type ProductCrossSellRecommendationFormRow = {
  productId: string;
  priority: number;
  enabled: boolean;
  title?: string;
  thumbnail?: string;
};

export type ProductBadge = "" | "Sale" | "Best" | "New";

export type ProductFormValues = {
  title: string;
  /** Optional, and empty is meaningful: it means "use the title" on the card. */
  shortName: string;
  slug: string;
  brand: string;
  category: string;
  description: string;
  howToUse: string;
  /** Sent to the API as `ingredients`. */
  specifications: string;
  keyIngredients: ProductKeyIngredient[];
  highlights: ProductHighlightFormRow[];
  price: string;
  salePrice: string;
  stock: string;
  variants: ProductVariantFormRow[];
  lowStockThreshold: string;
  availabilityMode: "in_stock" | "pre_order";
  preOrderExpectedArrivalDate: string;
  preOrderQuantityLimit: string;
  preOrderCustomerMessage: string;
  preOrderStatus: "accepting" | "closed" | "arrived";
  badge: ProductBadge;
  media: ProductMediaFormItem[];
  hoverImage: string;
  volume: string;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isPopularPick: boolean;
  crossSellRecommendations: ProductCrossSellRecommendationFormRow[];
};

export type ProductMutationPayload = {
  title: string;
  /** `''` clears it back to "use the title". */
  shortName?: string;
  slug?: string;
  brand: string;
  category: string;
  description: string;
  howToUse?: string;
  /** Specifications. `''` clears them. */
  ingredients?: string;
  keyIngredients?: ProductKeyIngredient[];
  highlights?: ProductHighlight[];
  price: number;
  salePrice?: number;
  stock: number;
  sizeOptions?: ProductVariantOption[];
  lowStockThreshold?: number | null;
  availabilityMode?: "in_stock" | "pre_order";
  preOrder?: {
    expectedArrivalDate?: string;
    quantityLimit?: number;
    customerMessage?: string;
    status?: "accepting" | "closed" | "arrived";
  };
  badge?: "Sale" | "Best" | "New";
  images: string[];
  media?: ProductMediaAsset[];
  hoverImage?: string;
  volume?: string;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isPopularPick: boolean;
  crossSellRecommendations?: ProductCrossSellRecommendation[];
};

export type ProductUpdatePayload = Partial<ProductMutationPayload>;

export type ProductArrivalPayload = {
  actualReceivedQuantity: number;
};

export type ProductResponse = {
  success: boolean;
  product: Product;
};

export type ProductDeleteResponse = {
  success: boolean;
  message?: string;
};

export type ProductsResponse = {
  success: boolean;
  count: number;
  totalProducts?: number;
  page: number;
  limit: number;
  totalPages: number;
  products: Product[];
};

export type ProductListFilters = {
  search?: string;
  category?: string;
  inStock?: boolean;
  page: number;
  limit: number;
};

/**
 * One existing product the server considers a possible duplicate of the title
 * being typed. The enforced rule (unique slug) still lives server-side; this is
 * the advisory list the form shows before saving.
 */
export type ProductDuplicateMatch = {
  id: string;
  title: string;
  brand: string;
  image?: string | null;
  volume?: string | null;
  slug?: string;
};

export type ProductDuplicateResponse = {
  success: boolean;
  matches: ProductDuplicateMatch[];
};
