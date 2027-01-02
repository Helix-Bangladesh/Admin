"use client";

import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ImageOff, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatApiError } from "@/lib/api-errors";
import {
  compressImageFile,
  MAX_COMPRESSED_IMAGE_SIZE_BYTES,
  MAX_IMAGE_INPUT_SIZE_BYTES,
} from "@/lib/image-optimizer";
import { formatBytes } from "@/lib/product-media";
import { uploadMediaImage, type MediaAssetType } from "@/services/media.service";
import { cn } from "@/lib/utils";

/**
 * A single-image picker that uploads through the **shared** media endpoint.
 *
 * The upload itself is not reimplemented here: it calls `uploadMediaImage`
 * (`services/media.service.ts`), the same `POST /api/media/images` client the
 * product gallery and the brand logo use. What this adds is the button + hidden
 * file input + preview + remove control around it, so a form that stores one URL
 * does not have to repeat that markup.
 *
 * The selected raster image is compressed to 900 KiB or less before using the shared
 * media endpoint. The optimizer validates the image's actual file signature; an
 * AVIF already within the target is preserved as AVIF, while an oversized one is
 * re-encoded to WebP/JPEG.
 */

/** Raster formats accepted by the media upload policy. */
const DEFAULT_ACCEPT = "image/png,image/jpeg,image/webp,image/avif";

type ImageUploadFieldProps = {
  /** The stored URL. `""` means nothing uploaded yet. */
  value: string;
  onChange: (url: string) => void;
  assetType: MediaAssetType;
  accept?: string;
  maxBytes?: number;
  tooLargeMessage?: string;
  uploadLabel?: string;
  replaceLabel?: string;
  uploadingLabel?: string;
  /** Show the "Remove" control once a URL exists. */
  showRemove?: boolean;
  /** Sizing/frame of the preview box, e.g. `aspect-[2103/748] w-full`. */
  previewClassName?: string;
  /** Fit of the image inside that box, e.g. `object-cover` or `object-contain`. */
  previewImageClassName?: string;
  helpText?: ReactNode;
  disabled?: boolean;
  /** Lets a parent disable its submit button while an upload is in flight. */
  onUploadingChange?: (uploading: boolean) => void;
  onUploaded?: (url: string) => void;
  /** When given, upload failures are reported here instead of inside the field. */
  onError?: (message: string) => void;
};

export function ImageUploadField({
  value,
  onChange,
  assetType,
  accept = DEFAULT_ACCEPT,
  maxBytes = MAX_IMAGE_INPUT_SIZE_BYTES,
  tooLargeMessage = "Images must be 5MB or smaller.",
  uploadLabel = "Upload image",
  replaceLabel = "Replace image",
  uploadingLabel = "Uploading...",
  showRemove = true,
  previewClassName,
  previewImageClassName,
  helpText,
  disabled = false,
  onUploadingChange,
  onUploaded,
  onError,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [optimizedSize, setOptimizedSize] = useState<number | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  const reportError = (message: string) => {
    setLocalError(message);
    onError?.(message);
  };

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    // Reset first: picking the same file twice in a row does not fire `change` otherwise.
    event.target.value = "";
    setLocalError(null);
    setOptimizedSize(null);
    setPreviewFailed(false);

    if (!file) {
      return;
    }

    if (file.size > Math.min(maxBytes, MAX_IMAGE_INPUT_SIZE_BYTES)) {
      reportError(tooLargeMessage);
      return;
    }

    setIsCompressing(true);
    onUploadingChange?.(true);

    try {
      const compressedFile = await compressImageFile(file, MAX_COMPRESSED_IMAGE_SIZE_BYTES);
      setOptimizedSize(compressedFile.size);
      setIsCompressing(false);
      setIsUploading(true);
      const uploaded = await uploadMediaImage(compressedFile, assetType);
      const url = uploaded.url ?? "";

      onChange(url);
      onUploaded?.(url);
    } catch (uploadError) {
      reportError(formatApiError(uploadError, "The image upload failed."));
    } finally {
      setIsCompressing(false);
      setIsUploading(false);
      onUploadingChange?.(false);
    }
  }

  const isDisabled = disabled || isCompressing || isUploading;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div
          className={cn(
            "flex items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-muted text-ink-faint",
            previewClassName ?? "h-24 w-40",
          )}
        >
          {value && !previewFailed ? (
            // eslint-disable-next-line @next/next/no-img-element -- this app never uses next/image; stored URLs may be on any host
            <img
              src={value}
              alt=""
              className={cn("h-full w-full", previewImageClassName ?? "object-contain")}
              onError={() => setPreviewFailed(true)}
            />
          ) : (
            <ImageOff className="h-5 w-5" aria-hidden />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isDisabled}
            onClick={() => inputRef.current?.click()}
          >
            {isCompressing || isUploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Upload className="h-4 w-4" aria-hidden />
            )}
            {isCompressing ? "Compressing..." : isUploading ? uploadingLabel : value ? replaceLabel : uploadLabel}
          </Button>

          <input
            ref={inputRef}
            type="file"
            className="hidden"
            disabled={isDisabled}
            onChange={(event) => void handleFile(event)}
            accept={accept}
          />

          {showRemove && value ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDisabled}
              onClick={() => {
                setPreviewFailed(false);
                onChange("");
              }}
            >
              Remove
            </Button>
          ) : null}
        </div>
      </div>

      {isCompressing ? (
        <p className="text-xs leading-5 text-ink-soft" role="status">
          Compressing image...
        </p>
      ) : optimizedSize !== null ? (
        <p className="text-xs leading-5 text-ink-soft" role="status">
          {formatBytes(optimizedSize)} (Optimized)
        </p>
      ) : null}

      {localError ? (
        <p className="text-xs leading-5 text-danger" role="alert">
          {localError}
        </p>
      ) : null}

      {helpText ? <p className="text-xs leading-5 text-ink-soft">{helpText}</p> : null}
    </div>
  );
}
