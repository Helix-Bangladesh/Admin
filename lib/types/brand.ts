/**
 * A storefront brand, as the admin API returns it.
 *
 * Mirrors the backend's `BrandView` serializer (`brand.service.ts` in
 * `backend`), which shapes the document explicitly — so the key is
 * `id`, never `_id`, and the optional fields are **absent** rather than empty
 * when a brand has no artwork. Test them with truthiness, not `!== undefined`.
 */

/** One entry of the reorder body. The API takes a bare array of these. */
export type BrandReorderEntry = {
  id: string;
  order: number;
};

/**
 * The create/update payload.
 *
 * `slug` is optional on purpose: the backend derives it from `name` via
 * `slugify()` when it is missing. The brand form never sends it — it shows the
 * derived value in a read-only field — so the API's own rule is the only thing
 * that decides what gets stored.
 *
 * There is deliberately NO `logoWidth` / `logoHeight` here. They exist on
 * {@link Brand} because the API returns them, but rendering uses fixed CSS
 * heights and nothing in this app reads, shows or writes them — so they must not
 * be sendable either.
 */
export type BrandInput = {
  name: string;
  slug?: string;
  logoUrl?: string;
  logoAlt?: string;
  showInNavbar?: boolean;
  showInMarquee?: boolean;
  visible?: boolean;
  order?: number;
};

/**
 * The PATCH body: the same fields, all optional, `name` included.
 *
 * Separate from {@link BrandInput} rather than `Partial<BrandInput>`-only at the
 * call site, because the backend's update schema is `.partial()` — a create needs
 * a name, an update does not, and one type cannot say both without making `name`
 * optional everywhere. The inline checkboxes on the list page send exactly one
 * field through this.
 */
export type BrandUpdateInput = Partial<BrandInput>;

export type Brand = {
  id: string;
  name: string;
  slug: string;
  /** ImageKit URL, or a site-relative path like `/brands/COSRX.svg`. Absent for most brands. */
  logoUrl?: string;
  logoAlt?: string;
  /**
   * Present because the API returns it — ImageKit reports the intrinsic size of
   * an uploaded SVG (measured: 24×24 for a `viewBox="0 0 24 24"` file). Nothing in
   * the admin reads, renders or sends these two: the storefront sizes brand logos
   * from CSS (`h-4` in the navbar, `h-[12px] md:h-[16px]` in the marquee), so a
   * stored dimension has no consumer. They are declared for parity only.
   */
  logoWidth?: number;
  logoHeight?: number;
  showInNavbar: boolean;
  showInMarquee: boolean;
  visible: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
};
