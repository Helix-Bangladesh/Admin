/**
 * One homepage hero slide.
 *
 * A slide is a poster image plus the URL it opens — no headline, badge or CTA is
 * built in code, because the artwork already carries them.
 */
export type HeroSlide = {
  id: string;
  imageUrl: string;
  mobileImageUrl?: string;
  targetUrl: string;
  altText?: string;
  order: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

/** `POST /api/admin/hero-slides` body. `order` is optional: the API appends. */
export type HeroSlideInput = {
  imageUrl: string;
  mobileImageUrl?: string;
  targetUrl: string;
  altText?: string;
  order?: number;
  isActive?: boolean;
};

/** `PATCH /api/admin/hero-slides/:id` body — only the supplied keys are written. */
export type HeroSlideUpdateInput = Partial<HeroSlideInput>;

/** One entry of the bulk reorder body, which is a bare array. */
export type HeroSlideReorderEntry = {
  id: string;
  order: number;
};
