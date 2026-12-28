export const CATEGORY_IMAGE_CATEGORIES = [
  { slug: "power-banks", label: "Power Banks" },
  { slug: "chargers", label: "Chargers" },
  { slug: "cables", label: "Cables" },
  { slug: "wireless-chargers", label: "Wireless Chargers" },
  { slug: "car-chargers", label: "Car Chargers" },
  { slug: "accessories", label: "Accessories" },
] as const;

export type CategoryImageSlug = (typeof CATEGORY_IMAGE_CATEGORIES)[number]["slug"];

/** A category picture uploaded from the admin Categories page. */
export type CategoryImage = {
  id?: string;
  categorySlug: string;
  imageUrl: string;
  altText?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type CategoryImageUpsertInput = {
  categorySlug: string;
  imageUrl: string;
  altText?: string;
  isActive?: boolean;
};
