import type { MegaMenuTarget, MegaMenuTargetKind } from "@/lib/types/mega-menu";

/**
 * Destination vocabulary for the mega-menu editor.
 *
 * The suggestions mirror the values the storefront's shop filters understand
 * (`app/(public)/shop/page.tsx`) and the brand list in `constants/site.ts`. They
 * are suggestions only — every value input is an `<input list>`, so a new
 * category or brand that already exists on a product can be entered without a
 * code change. That matters because `product.category` is a
 * free-form string, not a closed enum.
 */

export const MEGA_MENU_TARGET_LABELS: Record<MegaMenuTargetKind, string> = {
  category: "Category",
  ingredient: "Feature",
  brand: "Brand",
  search: "Search text",
};

/** Query-string key the shop page reads for each destination kind. */
const TARGET_QUERY_KEYS: Record<MegaMenuTargetKind, string> = {
  category: "category",
  ingredient: "ingredient",
  brand: "brand",
  search: "search",
};

export const MEGA_MENU_TARGET_OPTIONS: Record<MegaMenuTargetKind, string[]> = {
  category: ["power-banks", "chargers", "cables", "wireless-chargers", "car-chargers", "accessories"],
  ingredient: [],
  brand: ["Toocki"],
  /** Free text: arbitrary search terms are not enumerable. */
  search: [],
};

/** The storefront URL a target resolves to, shown as a live hint in the editor. */
export const megaMenuTargetHref = (target: MegaMenuTarget): string => {
  const value = target.value.trim();
  if (!value) return "";

  const params = new URLSearchParams({ [TARGET_QUERY_KEYS[target.kind]]: value });
  return `/shop?${params.toString()}`;
};

/** Where the "View All" link under every tab points. */
export const MEGA_MENU_VIEW_ALL_HREF = "/shop";
