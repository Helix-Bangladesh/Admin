export const MAX_PRODUCT_IMAGES = 6;

export function createProductMediaId(): string {
  const random = globalThis.crypto?.randomUUID?.();
  return random ? `product-media-${random}` : `product-media-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function formatBytes(bytes?: number | null): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
    return "Unknown size";
  }

  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDimensions(width?: number | null, height?: number | null): string {
  if (
    typeof width !== "number" ||
    !Number.isFinite(width) ||
    typeof height !== "number" ||
    !Number.isFinite(height)
  ) {
    return "Dimensions unavailable";
  }

  return `${Math.round(width)} x ${Math.round(height)}`;
}
