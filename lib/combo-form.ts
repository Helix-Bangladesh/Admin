import type { ProductMediaAsset, ProductMediaFormItem } from "@/lib/types/product";
import { slugify } from "@/lib/utils";
import type {
  Combo,
  ComboFormErrors,
  ComboFormValues,
  ComboMutationPayload,
} from "@/lib/types/combo";

function createLegacyMediaItem(url: string, index: number): ProductMediaFormItem {
  return {
    id: `combo-legacy-media-${index}-${Math.random().toString(36).slice(2, 8)}`,
    provider: "imagekit",
    fileId: null,
    url,
    name: `Legacy image ${index + 1}`,
    alt: "",
    sortOrder: index,
    status: "legacy",
    persistence: "saved",
  };
}

function normalizeMediaAssets(media?: ProductMediaAsset[] | null): ProductMediaFormItem[] {
  if (!Array.isArray(media) || media.length === 0) {
    return [];
  }

  return media
    .filter((asset): asset is ProductMediaAsset => Boolean(asset?.url?.trim()))
    .map((asset, index): ProductMediaFormItem => {
      const fileId = typeof asset.fileId === "string" && asset.fileId.trim() ? asset.fileId.trim() : null;

      return {
        id: fileId ? `combo-media-${fileId}` : `combo-legacy-media-${index}-${Math.random().toString(36).slice(2, 8)}`,
        provider: "imagekit",
        fileId,
        url: asset.url,
        name: asset.name ?? `Image ${index + 1}`,
        width: asset.width,
        height: asset.height,
        size: asset.size,
        mimeType: asset.mimeType,
        alt: asset.alt ?? "",
        sortOrder: asset.sortOrder ?? index,
        status: fileId ? "saved" : "legacy",
        persistence: "saved",
      };
    })
    .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
    .map((item, index) => ({ ...item, sortOrder: index }));
}

function parseLines(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function deriveSavings(price: number, compareAtPrice: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(compareAtPrice)) {
    return 0;
  }

  return compareAtPrice > price ? compareAtPrice - price : 0;
}

function parseNumber(value: string): number | null {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function emptyComboFormValues(): ComboFormValues {
  return {
    title: "",
    slug: "",
    description: "",
    badge: "",
    routineTag: "",
    price: "",
    compareAtPrice: "",
    savings: "0",
    includedItems: "",
    stock: "0",
    size: "",
    volume: "",
    concerns: "",
    isBestSeller: false,
    isNewArrival: false,
    media: [],
    hoverImage: "",
  };
}

export function comboToFormValues(combo: Combo): ComboFormValues {
  const price = Number(combo.price ?? 0);
  const compareAtPrice = Number(combo.compareAtPrice ?? 0);
  const media = normalizeMediaAssets(combo.media);
  const legacyImages =
    media.length > 0
      ? media
      : (combo.images ?? [])
          .filter((url): url is string => typeof url === "string" && url.trim().length > 0)
          .map((url, index) => createLegacyMediaItem(url, index));

  return {
    title: combo.title ?? combo.name ?? "",
    slug: combo.slug ?? "",
    description: combo.description ?? "",
    badge: combo.badge ?? "",
    routineTag: combo.routineTag ?? "",
    price: String(price),
    compareAtPrice: compareAtPrice > 0 ? String(compareAtPrice) : "",
    savings: String(deriveSavings(price, compareAtPrice)),
    includedItems: (combo.includedItems ?? []).join("\n"),
    stock: String(combo.stock ?? 0),
    size: combo.size ?? "",
    volume: combo.volume ?? "",
    concerns: (combo.concerns ?? []).join("\n"),
    isBestSeller: Boolean(combo.isBestSeller),
    isNewArrival: Boolean(combo.isNewArrival),
    media: legacyImages,
    hoverImage: combo.hoverImage ?? "",
  };
}

function mediaToPayload(media: ProductMediaFormItem[]): ProductMediaAsset[] {
  return media
    .filter((item) => typeof item.url === "string" && item.url.trim().length > 0)
    .map((item, index) => ({
      provider: "imagekit",
      fileId: typeof item.fileId === "string" && item.fileId.trim() ? item.fileId.trim() : null,
      url: item.url,
      name: item.name ?? `Image ${index + 1}`,
      width: typeof item.width === "number" && Number.isFinite(item.width) ? item.width : undefined,
      height: typeof item.height === "number" && Number.isFinite(item.height) ? item.height : undefined,
      size: typeof item.size === "number" && Number.isFinite(item.size) ? item.size : undefined,
      mimeType: typeof item.mimeType === "string" ? item.mimeType : undefined,
      alt: item.alt ?? "",
      sortOrder: index,
    }));
}

export function validateComboForm(values: ComboFormValues): ComboFormErrors {
  const errors: ComboFormErrors = {};
  const price = parseNumber(values.price);
  const compareAtPrice = parseNumber(values.compareAtPrice);
  const stock = parseNumber(values.stock);

  if (!values.title.trim()) {
    errors.title = "Title is required.";
  }

  if (price == null) {
    errors.price = "Price is required and must be a valid number.";
  } else if (price < 0) {
    errors.price = "Price cannot be negative.";
  }

  if (compareAtPrice != null) {
    if (compareAtPrice < 0) {
      errors.compareAtPrice = "Compare-at price cannot be negative.";
    } else if (price != null && compareAtPrice < price) {
      errors.compareAtPrice = "Compare-at price must be greater than or equal to price.";
    }
  }

  if (stock == null) {
    errors.stock = "Stock must be a valid number.";
  } else if (!Number.isInteger(stock) || stock < 0) {
    errors.stock = "Stock must be a non-negative whole number.";
  }

  if (!Array.isArray(values.media) || values.media.length === 0) {
    errors.media = "At least one image is required.";
  } else if (values.media.length > 6) {
    errors.media = "You can add up to 6 images.";
  }

  if (values.media.some((item) => item.status === "failed")) {
    errors.media = "Resolve failed image uploads before saving.";
  }

  return errors;
}

export function formValuesToPayload(values: ComboFormValues): ComboMutationPayload {
  const title = values.title.trim();
  const slug = values.slug.trim();
  const description = values.description.trim();
  const badge = values.badge.trim();
  const routineTag = values.routineTag.trim();
  const includedItems = parseLines(values.includedItems);
  const price = Number(values.price);
  const compareAtPrice = values.compareAtPrice.trim() ? Number(values.compareAtPrice) : undefined;
  const stock = values.stock.trim() ? Number(values.stock) : 0;
  const size = values.size.trim();
  const volume = values.volume.trim();
  const concerns = parseLines(values.concerns);
  const hoverImage = values.hoverImage.trim();
  const media = mediaToPayload(values.media);

  return {
    title,
    slug: slug || slugify(title) || undefined,
    description,
    badge: badge || undefined,
    routineTag: routineTag || undefined,
    price,
    compareAtPrice,
    includedItems,
    images: media.map((item) => item.url),
    media,
    hoverImage: hoverImage || undefined,
    size: size || undefined,
    volume: volume || undefined,
    concerns,
    isBestSeller: values.isBestSeller,
    isNewArrival: values.isNewArrival,
    stock,
  };
}

export function deriveComboSavings(values: ComboFormValues): string {
  const price = Number(values.price);
  const compareAtPrice = Number(values.compareAtPrice);

  if (!Number.isFinite(price) || !Number.isFinite(compareAtPrice)) {
    return "0";
  }

  return String(deriveSavings(price, compareAtPrice));
}
