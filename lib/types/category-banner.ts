/**
 * One homepage category banner: the wide image shown above a category's products.
 */
export type CategoryBanner = {
  id: string;
  categorySlug: string;
  imageUrl: string;
  /** Empty means the banner links to the category's shop page. */
  targetUrl: string;
  altText?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type CategoryBannerInput = {
  categorySlug: string;
  imageUrl: string;
  targetUrl?: string;
  altText?: string;
  isActive?: boolean;
};

export type CategoryBannerUpdateInput = Partial<CategoryBannerInput>;
