/** Tabs are a fixed set; only their label, cap and item list are editable. */
export const MEGA_MENU_TAB_IDS = ["product", "concern", "ingredient"] as const;
export type MegaMenuTabId = (typeof MEGA_MENU_TAB_IDS)[number];

export const MEGA_MENU_TARGET_KINDS = [
  "category",
  "ingredient",
  "brand",
  "search",
] as const;
export type MegaMenuTargetKind = (typeof MEGA_MENU_TARGET_KINDS)[number];

/** A destination, stored structurally so the storefront composes the URL. */
export type MegaMenuTarget = {
  kind: MegaMenuTargetKind;
  value: string;
};

export type MegaMenuItem = {
  id: string;
  label: string;
  target: MegaMenuTarget;
  /** Optional grouping label (routine step, benefit, A–Z bucket). */
  group?: string;
  visible: boolean;
};

export type MegaMenuTab = {
  id: MegaMenuTabId;
  label: string;
  maxItems: number;
  grouped: boolean;
  items: MegaMenuItem[];
};

/** Storefront "Shop" mega menu — the single record that drives the navbar panel. */
export type MegaMenuSettings = {
  singletonKey: "mega_menu";
  tabs: MegaMenuTab[];
};
