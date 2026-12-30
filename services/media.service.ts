import { api } from "@/lib/api";
import {
  assertCompressedForUpload,
  compressImageFile,
  ImageOptimizationError,
  MAX_COMPRESSED_IMAGE_SIZE_BYTES,
  MAX_UPLOAD_SIZE_BYTES,
} from "@/lib/image-optimizer";

/**
 * The asset types `POST /api/media/images` accepts.
 *
 * `brand-logo` is the only one allowed to store SVG, and it is the only reason
 * this union is wider than the three the upload widget was written for — see
 * `brand-form.tsx`, which uploads the raw file rather than sending it through
 * `optimizeImageFile` (that optimiser is raster-only by construction).
 */
export type MediaAssetType =
  | "product"
  | "combo"
  | "campaign"
  | "brand-logo"
  | "article"
  | "hero-slide"
  | "home-promise"
  | "category-banner"
  | "category-image";

export type MediaUploadResponseData = {
  provider: "imagekit";
  assetType: MediaAssetType;
  fileId: string | null;
  url: string | null;
  name: string | null;
  width: number | null;
  height: number | null;
  size: number | null;
  mimeType: string | null;
  fileType: string | null;
  thumbnailUrl: string | null;
};

export type MediaUploadResponse = {
  success: boolean;
  data: MediaUploadResponseData;
};

export type MediaDeleteResponse = {
  success: boolean;
  message?: string;
};

export async function uploadMediaImage(
  file: File,
  assetType: MediaAssetType = "product",
): Promise<MediaUploadResponseData> {
  const isSvg = file.type === "image/svg+xml";
  // Compression is decided by size, not by asset type or the declared MIME type:
  // a file whose `type` is blank or odd must not be able to skip the optimizer.
  const shouldCompress =
    !isSvg && (file.type === "" || file.type.startsWith("image/")) && file.size > MAX_COMPRESSED_IMAGE_SIZE_BYTES;
  const fileToUpload = shouldCompress ? await compressImageFile(file, MAX_COMPRESSED_IMAGE_SIZE_BYTES) : file;

  if (shouldCompress) {
    assertCompressedForUpload(fileToUpload, file);
  } else if (fileToUpload.size > MAX_UPLOAD_SIZE_BYTES) {
    console.error("[media-upload] Refusing oversized file", {
      assetType,
      fileBytes: fileToUpload.size,
      maxUploadBytes: MAX_UPLOAD_SIZE_BYTES,
    });
    throw new ImageOptimizationError(
      `Upload blocked: ${fileToUpload.size} bytes exceeds the 1.2 MB limit. The file was not sent.`,
    );
  }

  console.info("[media-upload] Sending", {
    assetType,
    name: fileToUpload.name,
    bytes: fileToUpload.size,
    compressed: shouldCompress,
  });

  const formData = new FormData();
  formData.append("file", fileToUpload);
  formData.append("assetType", assetType);

  const { data } = await api.post<MediaUploadResponse>("/media/images", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return {
    ...data.data,
    size: fileToUpload.size,
  };
}

export async function deleteMediaImage(fileId: string): Promise<void> {
  await api.delete<MediaDeleteResponse>(`/media/images/${encodeURIComponent(fileId)}`);
}
