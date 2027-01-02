import imageCompression from "browser-image-compression";

export type OptimizedImageMimeType = "image/jpeg" | "image/png" | "image/webp" | "image/avif";

export interface ImageOptimizationResult {
  file: File;
  originalSize: number;
  optimizedSize: number;
  originalWidth: number;
  originalHeight: number;
  optimizedWidth: number;
  optimizedHeight: number;
  compressionPercent: number;
  wasOptimized: boolean;
  detectedMimeType: OptimizedImageMimeType;
  preservedTransparency: boolean;
  outputMimeType: OptimizedImageMimeType;
  qualityUsed: number | null;
  targetSizeReached: boolean;
}

export class ImageOptimizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageOptimizationError";
  }
}

const MAX_INPUT_SIZE_BYTES = 25 * 1024 * 1024;
export const MAX_IMAGE_INPUT_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_COMPRESSED_IMAGE_SIZE_BYTES = 900 * 1024;
/** Hard ceiling for the bytes handed to `FormData`, whatever the compressor returns. */
export const MAX_UPLOAD_SIZE_BYTES = Math.floor(1.2 * 1024 * 1024);
const MAX_LONGEST_SIDE = 3000;
const NO_RECOMPRESS_SIZE_BYTES = 2 * 1024 * 1024;
const TARGET_SIZE_BYTES = 2 * 1024 * 1024;
const QUALITY_STEPS = [0.85, 0.8, 0.75];

const MIME_TO_EXTENSION: Record<OptimizedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

function isCanvasSupported(): boolean {
  return typeof document !== "undefined";
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function detectImageMimeType(file: File): Promise<OptimizedImageMimeType> {
  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());

  if (
    header.length >= 8 &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return "image/png";
  }

  if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return "image/jpeg";
  }

  if (header.length >= 12) {
    const riff = new TextDecoder().decode(header.slice(0, 4));
    const webp = new TextDecoder().decode(header.slice(8, 12));
    if (riff === "RIFF" && webp === "WEBP") {
      return "image/webp";
    }
  }

  // AVIF is an ISO-BMFF `ftyp` box carrying an `avif` / `avis` brand.
  if (header.length >= 16) {
    const ftyp = new TextDecoder().decode(header.slice(4, 8));
    if (ftyp === "ftyp") {
      const declaredSize = ((header[0] << 24) | (header[1] << 16) | (header[2] << 8) | header[3]) >>> 0;
      if (declaredSize >= 16) {
        const boxEnd = Math.min(declaredSize, header.length);
        const brands = [new TextDecoder().decode(header.slice(8, 12)).toLowerCase()];
        for (let offset = 16; offset + 4 <= boxEnd; offset += 4) {
          brands.push(new TextDecoder().decode(header.slice(offset, offset + 4)).toLowerCase());
        }
        if (brands.includes("avif") || brands.includes("avis")) {
          return "image/avif";
        }
      }
    }
  }

  throw new ImageOptimizationError("Unsupported image format. Only JPEG, PNG, WebP, and AVIF are allowed.");
}

function fitWithinBounds(width: number, height: number, maxSide: number): { width: number; height: number } {
  const longestSide = Math.max(width, height);
  if (longestSide <= maxSide) {
    return { width, height };
  }

  const scale = maxSide / longestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function loadImage(file: File): Promise<{ image: HTMLImageElement; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new window.Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        image,
        width: image.naturalWidth || image.width,
        height: image.naturalHeight || image.height,
      });
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new ImageOptimizationError("Failed to decode image"));
    };

    image.decoding = "async";
    image.src = objectUrl;
  });
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: OptimizedImageMimeType,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new ImageOptimizationError("Failed to encode optimized image"));
          return;
        }

        resolve(blob);
      },
      type,
      quality,
    );
  });
}

function createOptimizedName(originalName: string, mimeType: OptimizedImageMimeType): string {
  const baseName = originalName.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-");
  return `${baseName || "image"}-optimized.${MIME_TO_EXTENSION[mimeType]}`;
}

async function encodeWithQuality(canvas: HTMLCanvasElement, mimeType: OptimizedImageMimeType) {
  let fallbackBlob: Blob | null = null;

  for (const quality of QUALITY_STEPS) {
    const blob = await canvasToBlob(canvas, mimeType, quality);
    fallbackBlob = blob;

    if (blob.size <= TARGET_SIZE_BYTES) {
      return { blob, qualityUsed: quality };
    }
  }

  if (!fallbackBlob) {
    throw new ImageOptimizationError("Failed to encode optimized image");
  }

  return { blob: fallbackBlob, qualityUsed: QUALITY_STEPS[QUALITY_STEPS.length - 1] };
}

async function detectTransparency(image: HTMLImageElement, width: number, height: number): Promise<boolean> {
  const sampleWidth = Math.min(128, width);
  const sampleHeight = Math.min(128, height);
  const canvas = createCanvas(sampleWidth, sampleHeight);
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    return false;
  }

  context.drawImage(image, 0, 0, sampleWidth, sampleHeight);
  const pixels = context.getImageData(0, 0, sampleWidth, sampleHeight).data;

  for (let index = 3; index < pixels.length; index += 4) {
    if (pixels[index] < 255) {
      return true;
    }
  }

  return false;
}

async function prepareCanvas(file: File) {
  if (!isCanvasSupported()) {
    throw new ImageOptimizationError("Image optimization is only available in the browser");
  }

  if (file.size > MAX_INPUT_SIZE_BYTES) {
    throw new ImageOptimizationError("File exceeds the 25 MB input limit");
  }

  const detectedMimeType = await detectImageMimeType(file);
  const { image, width: originalWidth, height: originalHeight } = await loadImage(file);
  const originalSize = file.size;
  const hasTransparency =
    detectedMimeType === "image/png" || detectedMimeType === "image/avif"
      ? await detectTransparency(image, originalWidth, originalHeight)
      : false;
  const targetDimensions = fitWithinBounds(originalWidth, originalHeight, MAX_LONGEST_SIDE);
  const canvas = createCanvas(targetDimensions.width, targetDimensions.height);
  const context = canvas.getContext("2d");

  if (!context) {
    throw new ImageOptimizationError("Canvas rendering is not supported in this browser");
  }

  context.drawImage(image, 0, 0, targetDimensions.width, targetDimensions.height);

  return {
    detectedMimeType,
    originalWidth,
    originalHeight,
    originalSize,
    hasTransparency,
    targetDimensions,
    canvas,
  };
}

export async function optimizeImageFile(file: File): Promise<ImageOptimizationResult> {
  const {
    detectedMimeType,
    originalWidth,
    originalHeight,
    originalSize,
    hasTransparency,
    targetDimensions,
    canvas,
  } = await prepareCanvas(file);

  const longestSide = Math.max(originalWidth, originalHeight);

  if (originalSize <= NO_RECOMPRESS_SIZE_BYTES && longestSide <= MAX_LONGEST_SIDE) {
    return {
      file,
      originalSize,
      optimizedSize: originalSize,
      originalWidth,
      originalHeight,
      optimizedWidth: originalWidth,
      optimizedHeight: originalHeight,
      compressionPercent: 0,
      wasOptimized: false,
      detectedMimeType,
      preservedTransparency: hasTransparency,
      outputMimeType: detectedMimeType,
      qualityUsed: null,
      targetSizeReached: true,
    };
  }

  let outputMimeType: OptimizedImageMimeType;
  let blob: Blob;
  let qualityUsed: number | null = null;

  if (detectedMimeType === "image/png" && hasTransparency) {
    outputMimeType = "image/png";
    blob = await canvasToBlob(canvas, outputMimeType);
  } else if (detectedMimeType === "image/avif") {
    // Browsers decode AVIF but cannot reliably encode it through canvas, so an
    // oversized AVIF is re-encoded to WebP, which preserves alpha efficiently.
    outputMimeType = "image/webp";
    const encoded = await encodeWithQuality(canvas, outputMimeType);
    blob = encoded.blob;
    qualityUsed = encoded.qualityUsed;
  } else {
    outputMimeType = "image/jpeg";
    const encoded = await encodeWithQuality(canvas, outputMimeType);
    blob = encoded.blob;
    qualityUsed = encoded.qualityUsed;
  }

  const optimizedFile = new File([blob], createOptimizedName(file.name, outputMimeType), {
    type: blob.type || outputMimeType,
    lastModified: Date.now(),
  });

  const optimizedSize = optimizedFile.size;

  return {
    file: optimizedFile,
    originalSize,
    optimizedSize,
    originalWidth,
    originalHeight,
    optimizedWidth: targetDimensions.width,
    optimizedHeight: targetDimensions.height,
    compressionPercent:
      originalSize === 0 ? 0 : Math.max(0, Math.round((1 - optimizedSize / originalSize) * 100)),
    wasOptimized:
      optimizedSize < originalSize ||
      targetDimensions.width !== originalWidth ||
      targetDimensions.height !== originalHeight,
    detectedMimeType,
    preservedTransparency:
      detectedMimeType === "image/png" || detectedMimeType === "image/avif" ? hasTransparency : false,
    outputMimeType,
    qualityUsed,
    targetSizeReached: optimizedSize <= TARGET_SIZE_BYTES,
  };
}

/**
 * Compresses `file` to at most `maxSizeBytes` using `browser-image-compression`.
 *
 * WebP is tried first with JPEG as a format fallback. Compression failures are
 * logged with the attempted format and surfaced to the caller; the original file
 * is never returned as a fallback.
 */
export async function compressImageFile(file: File, maxSizeBytes: number): Promise<File> {
  const detectedType = await detectImageMimeType(file);

  // AVIF is already the most efficient format we accept, and browsers cannot
  // reliably encode back to AVIF via canvas. Keep a small AVIF as-is (renamed
  // with the optimizer marker); only an oversized one is decoded and re-encoded.
  if (detectedType === "image/avif" && file.size <= maxSizeBytes) {
    return new File([file], createOptimizedName(file.name, "image/avif"), {
      type: "image/avif",
      lastModified: Date.now(),
    });
  }

  const outputTypes: OptimizedImageMimeType[] = ["image/webp", "image/jpeg"];
  const failures: string[] = [];

  for (const outputType of outputTypes) {
    console.info("[image-compression] Starting", {
      inputBytes: file.size,
      maxSizeBytes,
      outputType,
      maxSizeMB: 0.9,
      maxWidthOrHeight: 1200,
      initialQuality: 0.75,
      useWebWorker: true,
      workerUrl: "/lib/browser-image-compression.js",
    });

    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.9,
        maxWidthOrHeight: 1200,
        initialQuality: 0.75,
        useWebWorker: true,
        fileType: outputType,
        libURL: "/lib/browser-image-compression.js",
      });
      const actualType =
        compressed.type === "image/webp" ||
        compressed.type === "image/jpeg" ||
        compressed.type === "image/png" ||
        compressed.type === "image/avif"
          ? compressed.type
          : outputType;
      const optimizedFile = new File([compressed], createOptimizedName(file.name, actualType), {
        type: actualType,
        lastModified: Date.now(),
      });

      console.info("[image-compression] Finished", {
        outputBytes: optimizedFile.size,
        outputType: optimizedFile.type,
        maxSizeBytes,
      });

      if (optimizedFile.size <= maxSizeBytes) {
        return optimizedFile;
      }

      const message = `Compression returned ${optimizedFile.size} bytes, above the ${maxSizeBytes}-byte limit.`;
      failures.push(`${outputType}: ${message}`);
      console.error("[image-compression] Output exceeds limit", {
        outputType,
        outputBytes: optimizedFile.size,
        maxSizeBytes,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push(`${outputType}: ${message}`);
      console.error("[image-compression] Failed", { outputType, error });
    }
  }

  throw new ImageOptimizationError(
    `Failed to compress - file too large. ${failures.join(" | ") || "No supported output format reached the size limit."}`,
  );
}

/**
 * The last check before the bytes go into `FormData`.
 *
 * `compressImageFile` already refuses an oversized result, but this re-derives the
 * decision from the `File` that is about to be uploaded instead of trusting the
 * caller. It also rejects a result that is not smaller than the original, which is
 * how a compressor that silently hands the input back would otherwise slip through
 * as if it had worked.
 */
export function assertCompressedForUpload(
  compressed: File,
  original: File,
  maxSizeBytes: number = MAX_COMPRESSED_IMAGE_SIZE_BYTES,
): void {
  if (compressed.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new ImageOptimizationError(
      `Failed to compress - file too large. ${compressed.size} bytes is above the 1.2 MB upload limit; nothing was uploaded.`,
    );
  }

  if (compressed.size > maxSizeBytes) {
    throw new ImageOptimizationError(
      `Failed to compress - file too large. ${compressed.size} bytes is above the ${maxSizeBytes}-byte target; nothing was uploaded.`,
    );
  }

  if (compressed.size >= original.size && original.size > maxSizeBytes) {
    throw new ImageOptimizationError(
      "Failed to compress - the optimizer returned a file no smaller than the original; nothing was uploaded.",
    );
  }
}
