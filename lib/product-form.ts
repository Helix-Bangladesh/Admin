import type {
  Product,
  ProductFormValues,
  ProductMediaFormItem,
  ProductMediaAsset,
  ProductMutationPayload,
  ProductVariantFormRow,
  ProductVariantOption,
} from "@/lib/types/product";
import { slugify } from "@/lib/utils";

/**
 * The `shortName` limits.
 *
 * 60 characters is a hard maximum, not advice: the value lands on a product card, where
 * anything longer wraps past two lines and pushes the price out of view.
 *
 * Spaces are ordinary characters here. Every count in this file is plain `value.length`,
 * which is the same number the input's `maxLength` enforces and the schema checks, so the
 * counter, the input and the API all agree on one quantity. There is no word budget.
 */
export const SHORT_NAME_MAX_CHARS = 60;

/**
 * The full product name's ceiling, measured the same way — spaces included.
 *
 * Also the input's `maxLength`, so the counter, the input and the API all stop at the same
 * character.
 */
export const PRODUCT_TITLE_MAX_CHARS = 150;

/**
 * The remaining long-text ceilings, measured with spaces counted like the two names above.
 *
 * These are the textarea `maxLength` values as well, so each counter and its textarea
 * stop at the same character.
 */
/**
 * Every limit in this form is a CHARACTER count, so all counters read the same way and
 * there is one kind of number to reason about.
 *
 * 300-word budgets were tried on the two prose fields and removed: a word count is not
 * comparable with the character ceilings around it, so with both rules in place they disagreed
 * about which one was going to stop you. Do not reintroduce them.
 */
export const DESCRIPTION_MAX_CHARS = 500;
export const HOW_TO_USE_MAX_CHARS = 300;
/** Mirrors `INGREDIENTS_MAX_CHARS` in the backend, which stores the specifications. */
export const SPECIFICATIONS_MAX_CHARS = 1000;

/**
 * How many key ingredients a product may list.
 *
 * Mirrors `MAX_KEY_INGREDIENTS` in `backend/src/product/product.schemas.ts`:
 * the backend refuses a sixth entry, so the form stops offering one before that happens.
 */
export const MAX_KEY_INGREDIENTS = 5;

/** Mirrors `MAX_PRODUCT_HIGHLIGHTS` in the backend product schemas. */
export const MAX_PRODUCT_HIGHLIGHTS = 6;

/** The share of a limit at which a counter turns red, before the limit is actually hit. */
export const COUNTER_WARNING_RATIO = 0.9;

/** Whether a counter should warn: at 90% of its limit, as a margin before the limit. */
export function isCounterNearLimit(count: number, limit: number): boolean {
  return limit > 0 && count >= limit * COUNTER_WARNING_RATIO;
}

import { createProductMediaId } from "@/lib/product-media";

export function emptyProductFormValues(): ProductFormValues {
  return {
    title: "",
    shortName: "",
    slug: "",
    brand: "Toocki",
    category: "",
    description: "",
    howToUse: "",
    specifications: "",
    keyIngredients: [],
    highlights: [],
    price: "",
    salePrice: "",
    stock: "0",
    variants: [],
    lowStockThreshold: "",
    availabilityMode: "in_stock",
    preOrderExpectedArrivalDate: "",
    preOrderQuantityLimit: "",
    preOrderCustomerMessage: "",
    preOrderStatus: "accepting",
    badge: "",
    media: [],
    hoverImage: "",
    volume: "",
    isBestSeller: false,
    isNewArrival: false,
    isPopularPick: false,
    crossSellRecommendations: [],
  };
}

/**
 * Trims and validates the key-ingredient rows, dropping rows that are entirely empty.
 *
 * A key ingredient is a name only — the optional description was removed — so a row with
 * no name has nothing to save. Empty rows are skipped (they are what "+ Add Ingredient"
 * creates), while a row that was typed into and then cleared is also skipped rather than
 * failing the whole save.
 */
function normalizeKeyIngredientRows(
  rows: ProductFormValues["keyIngredients"],
): { items: ProductFormValues["keyIngredients"]; error?: string } {
  const items: ProductFormValues["keyIngredients"] = [];

  for (const row of rows ?? []) {
    const name = row.name.trim();

    if (!name) {
      continue;
    }

    items.push({ name });
  }

  if (items.length > MAX_KEY_INGREDIENTS) {
    return {
      items: [],
      error: `Key features cannot include more than ${MAX_KEY_INGREDIENTS} entries.`,
    };
  }

  return { items };
}

function normalizeProductHighlightRows(
  rows: ProductFormValues["highlights"],
): { items: ProductFormValues["highlights"]; error?: string } {
  const active = (rows ?? []).filter((row) => row.mobileImage.trim() || row.desktopImage.trim());

  if (active.length > MAX_PRODUCT_HIGHLIGHTS) {
    return {
      items: [],
      error: `Quick highlights cannot include more than ${MAX_PRODUCT_HIGHLIGHTS} entries.`,
    };
  }

  const items: ProductFormValues["highlights"] = [];

  for (const row of active) {
    const mobileImage = row.mobileImage.trim();
    const desktopImage = row.desktopImage.trim();

    if (!mobileImage || !desktopImage) {
      return {
        items: [],
        error: "Each quick highlight requires both a mobile image and a laptop image.",
      };
    }

    items.push({ mobileImage, desktopImage });
  }

  return { items };
}

function toFormMediaItem(
  asset: ProductMediaAsset | string,
  index: number,
  fallbackStatus: ProductMediaFormItem["status"] = "saved",
): ProductMediaFormItem {
  if (typeof asset === "string") {
    return {
      id: `${asset}-${index}`,
      provider: "imagekit",
      fileId: null,
      url: asset,
      status: "legacy",
      persistence: "saved",
      sortOrder: index,
    };
  }

  const fileId = typeof asset.fileId === "string" && asset.fileId.trim() ? asset.fileId.trim() : null;

  return {
    ...asset,
    id: fileId ? `media-${fileId}` : createProductMediaId(),
    provider: "imagekit",
    fileId,
    status:
      fileId || fallbackStatus === "uploaded"
        ? fallbackStatus
        : "legacy",
    persistence: fileId ? fallbackStatus === "uploaded" ? "pending-save" : "saved" : "saved",
    sortOrder: typeof asset.sortOrder === "number" ? asset.sortOrder : index,
  };
}

export function productToFormValues(product: Product): ProductFormValues {
  const hasDiscount = Boolean(
    product.compareAtPrice &&
      product.compareAtPrice > product.price &&
      product.price >= 0,
  );
  const rawMedia = product.media?.length ? product.media : (product.images ?? []);

  return {
    title: product.title ?? product.name ?? "",
    // A stored short name that is just a copy of the title IS the fallback, so it is
    // shown as blank — which is what it means. That also keeps it from going stale: a
    // saved copy would keep the old name after the title is edited, while blank follows
    // the title by definition.
    shortName: (product.shortName ?? "") !== (product.title ?? "") ? (product.shortName ?? "") : "",
    slug: product.slug ?? "",
    brand: product.brand?.trim() || "Toocki",
    category: product.category ?? "",
    description: product.description ?? "",
    howToUse: product.howToUse ?? "",
    specifications: product.ingredients ?? "",
    keyIngredients: (product.keyIngredients ?? []).map((row) => ({
      name: row.name ?? "",
    })),
    highlights: (product.highlights ?? []).map((row) => ({
      mobileImage: row.mobileImage ?? "",
      desktopImage: row.desktopImage ?? "",
    })),
    price: String(hasDiscount ? product.compareAtPrice ?? product.price : product.price ?? ""),
    salePrice: hasDiscount ? String(product.price) : product.salePrice ? String(product.salePrice) : "",
    stock: String(product.stock ?? 0),
    variants: (product.sizeOptions ?? []).map((option) => ({
      label: option.label ?? "",
      sku: option.sku ?? "",
      price: String(option.price ?? ""),
      compareAtPrice:
        option.compareAtPrice !== undefined && option.compareAtPrice !== null
          ? String(option.compareAtPrice)
          : "",
      stock: String(option.stock ?? 0),
      image: option.image ?? option.images?.[0] ?? "",
      images: option.images ?? (option.image ? [option.image] : []),
    })),
    lowStockThreshold:
      product.lowStockThreshold === undefined || product.lowStockThreshold === null
        ? ""
        : String(product.lowStockThreshold),
    availabilityMode: product.availabilityMode === "pre_order" ? "pre_order" : "in_stock",
    preOrderExpectedArrivalDate: product.preOrder?.expectedArrivalDate
      ? new Date(product.preOrder.expectedArrivalDate).toISOString().slice(0, 10)
      : "",
    preOrderQuantityLimit:
      product.preOrder?.quantityLimit === undefined || product.preOrder.quantityLimit === null
        ? ""
        : String(product.preOrder.quantityLimit),
    preOrderCustomerMessage: product.preOrder?.customerMessage ?? "",
    preOrderStatus: product.preOrder?.status ?? "accepting",
    badge:
      product.badge === "Sale" || product.badge === "Best" || product.badge === "New"
        ? product.badge
        : "",
    media: rawMedia.map((asset, index) => toFormMediaItem(asset, index)),
    hoverImage: product.hoverImage ?? "",
    volume: (product as { volume?: string }).volume ?? "",
    isBestSeller: Boolean(product.isBestSeller),
    isNewArrival: Boolean(product.isNewArrival),
    isPopularPick: Boolean(product.isPopularPick),
    crossSellRecommendations: (product.crossSellRecommendations ?? []).map((row) => {
      const populatedProduct = typeof row.productId === "object" ? row.productId : null;
      const productId =
        typeof row.productId === "string"
          ? row.productId
          : String(populatedProduct?.id ?? populatedProduct?._id ?? "");

      return {
        productId,
        title: populatedProduct?.title ?? populatedProduct?.name,
        thumbnail: populatedProduct?.images?.[0],
        priority: Number.isFinite(Number(row.priority)) ? Number(row.priority) : 0,
        enabled: row.enabled ?? true,
      };
    }).filter((row) => row.productId),
  };
}

function parseCsv(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function parseNumber(value: string, label: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${label} must be a valid number.`);
  }
  return parsed;
}

function parseVariantRows(
  rows: ProductVariantFormRow[] = [],
): { variants: ProductVariantOption[]; errors: string[] } {
  const variants: ProductVariantOption[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  rows.forEach((row, index) => {
    const prefix = `Colour variant ${index + 1}`;
    const label = row.label.trim();
    const selling = Number(row.price);
    const stock = Number(row.stock);
    const originalText = row.compareAtPrice.trim();
    const original = originalText ? Number(originalText) : undefined;
    let valid = true;

    if (!label) {
      errors.push(`${prefix}: colour name is required.`);
      valid = false;
    } else if (seen.has(label.toLowerCase())) {
      errors.push(`${prefix}: colour name "${label}" is duplicated.`);
      valid = false;
    } else {
      seen.add(label.toLowerCase());
    }

    if (!row.price.trim() || !Number.isFinite(selling) || selling < 0) {
      errors.push(`${prefix}: selling price must be a valid non-negative number.`);
      valid = false;
    }
    if (originalText) {
      if (!Number.isFinite(original) || (original as number) < 0) {
        errors.push(`${prefix}: original price must be a valid non-negative number.`);
        valid = false;
      } else if (Number.isFinite(selling) && (original as number) <= selling) {
        errors.push(`${prefix}: original price must be higher than the selling price.`);
        valid = false;
      }
    }
    if (!row.stock.trim() || !Number.isFinite(stock) || stock < 0 || !Number.isInteger(stock)) {
      errors.push(`${prefix}: stock must be a non-negative whole number.`);
      valid = false;
    }

    if (!valid) return;

    const image = row.image.trim();
    const existingImages = (row.images ?? []).map((entry) => entry.trim()).filter(Boolean);
    const images = image
      ? [image, ...existingImages.filter((entry) => entry !== image)]
      : [];
    variants.push({
      label,
      ...(row.sku.trim() ? { sku: row.sku.trim() } : {}),
      price: selling,
      ...(original !== undefined ? { compareAtPrice: original } : {}),
      stock,
      ...(image ? { image } : {}),
      ...(images.length ? { images } : {}),
    });
  });

  return { variants, errors };
}

export function validateProductForm(values: ProductFormValues): string[] {
  const errors: string[] = [];

  if (!values.title.trim()) errors.push("Product title is required.");
  if (values.title.length > PRODUCT_TITLE_MAX_CHARS) {
    errors.push(`Product title must be ${PRODUCT_TITLE_MAX_CHARS} characters or fewer.`);
  }

  // Optional: blank means "use the full title", which the API resolves on read. Only a
  // supplied value is measured, which is why the check is guarded rather than
  // unconditional.
  if (values.shortName.length > SHORT_NAME_MAX_CHARS) {
    errors.push(`Short name must be ${SHORT_NAME_MAX_CHARS} characters or fewer.`);
  }

  if (!values.category.trim()) errors.push("Category is required.");
  if (!values.description.trim()) errors.push("Description is required.");
  if (values.description.length > DESCRIPTION_MAX_CHARS) {
    errors.push(`Description must be ${DESCRIPTION_MAX_CHARS} characters or fewer.`);
  }

  if (values.howToUse.length > HOW_TO_USE_MAX_CHARS) {
    errors.push(`User manual must be ${HOW_TO_USE_MAX_CHARS} characters or fewer.`);
  }

  if (values.specifications.length > SPECIFICATIONS_MAX_CHARS) {
    errors.push(`Specifications must be ${SPECIFICATIONS_MAX_CHARS} characters or fewer.`);
  }

  if ((values.media ?? []).length === 0) errors.push("At least one product image is required.");

  const hasVariants = (values.variants ?? []).length > 0;
  if (hasVariants) {
    const variantResult = parseVariantRows(values.variants);
    errors.push(...variantResult.errors);
    if (values.availabilityMode === "pre_order") {
      errors.push("Products with colour variants cannot be pre-order.");
    }
  } else {
    // Inventory, minus the low stock threshold: that one has a meaningful empty state
    // ("use the global threshold") which the other two do not.
    if (!values.stock.trim()) errors.push("Stock is required.");
    if (!values.price.trim()) errors.push("Price is required.");

    const price = Number(values.price);
    if (values.price.trim() && (!Number.isFinite(price) || price < 0)) {
      errors.push("Price must be a valid non-negative number.");
    }

    if (values.salePrice.trim()) {
      const salePrice = Number(values.salePrice);
      if (!Number.isFinite(salePrice) || salePrice < 0) {
        errors.push("Sale price must be a valid non-negative number.");
      } else if (Number.isFinite(price) && salePrice >= price) {
        errors.push("Sale price must be lower than the current price.");
      }
    }

    if (values.stock.trim()) {
      const stock = Number(values.stock);
      if (!Number.isFinite(stock) || stock < 0) {
        errors.push("Stock must be a valid non-negative number.");
      } else if (!Number.isInteger(stock)) {
        errors.push("Stock must be a non-negative whole number.");
      }
    }
  }

  if (values.lowStockThreshold.trim()) {
    const lowStockThreshold = Number(values.lowStockThreshold);
    if (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0) {
      errors.push("Low stock threshold must be a valid non-negative number.");
    } else if (!Number.isInteger(lowStockThreshold)) {
      errors.push("Low stock threshold must be a non-negative whole number.");
    }
  }

  if (values.availabilityMode === "pre_order") {
    if (!values.preOrderExpectedArrivalDate.trim()) {
      errors.push("Expected arrival date is required for pre-order products.");
    }

    const quantityLimit = Number(values.preOrderQuantityLimit);
    if (!values.preOrderQuantityLimit.trim() || !Number.isFinite(quantityLimit) || quantityLimit < 0 || !Number.isInteger(quantityLimit)) {
      errors.push("Pre-order quantity limit must be a non-negative whole number.");
    }
  }

  // The backend requires at least one key ingredient (create rejects an empty list, and
  // an update rejects an explicitly empty one), so the form says so before the request.
  const keyIngredientResult = normalizeKeyIngredientRows(values.keyIngredients);
  if (keyIngredientResult.error) {
    errors.push(keyIngredientResult.error);
  } else if (keyIngredientResult.items.length === 0) {
    errors.push("At least one key feature is required.");
  }

  const highlightResult = normalizeProductHighlightRows(values.highlights);
  if (highlightResult.error) {
    errors.push(highlightResult.error);
  }

  const recommendationIds = new Set<string>();
  for (const recommendation of values.crossSellRecommendations ?? []) {
    if (!recommendation.productId) {
      errors.push("Each cross-sell recommendation requires a product.");
      continue;
    }

    if (recommendationIds.has(recommendation.productId)) {
      errors.push("Cross-sell recommendations cannot include the same product twice.");
    }
    recommendationIds.add(recommendation.productId);

    if (!Number.isFinite(recommendation.priority) || recommendation.priority < 0) {
      errors.push("Cross-sell priority must be a valid non-negative number.");
    }
  }

  return errors;
}

export function formValuesToPayload(values: ProductFormValues): ProductMutationPayload {
  const title = values.title.trim();
  // `''` is sent rather than omitted: on update an absent key means "leave it alone",
  // so blanking the field could never clear a stored short name.
  const shortName = values.shortName.trim();
  const slug = values.slug.trim();
  const brand = values.brand.trim() || "Toocki";
  const category = values.category.trim();
  const description = values.description.trim();
  const howToUse = values.howToUse.trim();
  // `''` is sent rather than omitted, so blanking the box clears the stored value.
  const specifications = values.specifications.trim();
  let price = parseNumber(values.price, "Price");
  let salePrice = values.salePrice.trim() ? parseNumber(values.salePrice, "Sale price") : undefined;
  let stock = values.stock.trim() ? parseNumber(values.stock, "Stock") : 0;
  const variants = parseVariantRows(values.variants).variants;
  if (variants.length > 0) {
    const first = variants[0];
    price = first.compareAtPrice ?? first.price;
    salePrice = first.compareAtPrice ? first.price : undefined;
    stock = variants.reduce((sum, variant) => sum + variant.stock, 0);
  }
  const lowStockThreshold = values.lowStockThreshold.trim()
    ? parseNumber(values.lowStockThreshold, "Low stock threshold")
    : null;
  const hoverImage = values.hoverImage.trim();
  // Normalized here rather than on keystroke alone, so a value that arrived by paste or
  // from an older client is written in the same shape as one that was typed.
  const volume = values.volume.trim();
  const keyIngredients = normalizeKeyIngredientRows(values.keyIngredients).items;
  const highlights = normalizeProductHighlightRows(values.highlights).items.map(
    ({ mobileImage, desktopImage }) => ({ mobileImage, desktopImage }),
  );
  const availabilityMode = values.availabilityMode;
  const badge =
    values.badge === "Sale" || values.badge === "Best" || values.badge === "New"
      ? values.badge
      : undefined;
  const media = (values.media ?? []).map((item, index) => ({
    provider: "imagekit" as const,
    fileId: typeof item.fileId === "string" && item.fileId.trim() ? item.fileId.trim() : null,
    url: item.url.trim(),
    name: item.name?.trim() || undefined,
    width: typeof item.width === "number" ? item.width : undefined,
    height: typeof item.height === "number" ? item.height : undefined,
    size: typeof item.size === "number" ? item.size : undefined,
    mimeType: item.mimeType?.trim() || undefined,
    alt: item.alt?.trim() || undefined,
    sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : index,
  }));
  const images = media.map((item) => item.url).filter(Boolean);

  return {
    title,
    shortName,
    slug: slug || slugify(title) || undefined,
    brand,
    category,
    description,
    howToUse,
    ingredients: specifications,
    keyIngredients,
    highlights,
    price,
    salePrice,
    stock,
    sizeOptions: variants,
    lowStockThreshold,
    availabilityMode,
    preOrder:
      availabilityMode === "pre_order"
        ? {
            expectedArrivalDate: values.preOrderExpectedArrivalDate,
            quantityLimit: parseNumber(values.preOrderQuantityLimit, "Pre-order quantity limit"),
            customerMessage: values.preOrderCustomerMessage.trim() || undefined,
            status: values.preOrderStatus,
          }
        : undefined,
    badge,
    images,
    media,
    hoverImage: hoverImage || undefined,
    // `''` is sent so that blanking the box clears the stored value.
    volume,
    isBestSeller: values.isBestSeller,
    isNewArrival: values.isNewArrival,
    isPopularPick: values.isPopularPick,
    crossSellRecommendations: (values.crossSellRecommendations ?? [])
      .map((row) => ({
        productId: row.productId,
        priority: Number(row.priority),
        enabled: row.enabled,
      }))
      .sort((a, b) => {
        if (b.priority !== a.priority) return b.priority - a.priority;
        return a.productId.localeCompare(b.productId);
      }),
  };
}
