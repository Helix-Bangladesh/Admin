/** A storefront category, as the admin API returns it. */
export type Category = {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  imageAlt?: string;
  order: number;
  isActive: boolean;
  /** Admin list only: number of products currently assigned to this category. */
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
};

/** Create payload. `slug` is optional — the API derives it from `name`. */
export type CategoryInput = {
  name: string;
  slug?: string;
  imageUrl?: string;
  imageAlt?: string;
  order?: number;
  isActive?: boolean;
};

/** PATCH payload — the slug is fixed once created so product links stay valid. */
export type CategoryUpdateInput = Partial<Omit<CategoryInput, "slug">>;
