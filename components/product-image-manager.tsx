"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Loader2,
  MousePointer2,
  MoveHorizontal,
  PencilLine,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  MAX_PRODUCT_IMAGES,
  createProductMediaId,
  formatBytes,
  formatDimensions,
} from "@/lib/product-media";
import {
  assertCompressedForUpload,
  compressImageFile,
  ImageOptimizationError,
  MAX_COMPRESSED_IMAGE_SIZE_BYTES,
  MAX_IMAGE_INPUT_SIZE_BYTES,
} from "@/lib/image-optimizer";
import {
  deleteMediaImage,
  uploadMediaImage,
} from "@/services/media.service";
import type {
  ProductMediaAsset,
  ProductMediaFormItem,
} from "@/lib/types/product";
import { cn } from "@/lib/utils";
import { formatStatusLabel } from "@/lib/media-status";

type DraftStatus = "queued" | "optimizing" | "uploading" | "failed";
type DraftFailureStage = "compression" | "upload";

type AddDraft = {
  id: string;
  file: File;
  previewUrl: string;
  status: DraftStatus;
  compressedSize?: number;
  failureStage?: DraftFailureStage;
  error?: string;
  cancelled?: boolean;
};

type ReplacementDraft = {
  id: string;
  targetId: string;
  file: File;
  previewUrl: string;
  status: DraftStatus;
  compressedSize?: number;
  failureStage?: DraftFailureStage;
  error?: string;
  cancelled?: boolean;
};

type PendingRemoval = {
  itemId: string;
};

export type ProductImageManagerState = {
  isProcessing: boolean;
  hasUploadErrors: boolean;
};

export type ProductImageManagerHandle = {
  commitSuccessfulSave: () => Promise<{ cleanupErrors: string[] }>;
};

type ProductImageManagerProps = {
  value: ProductMediaFormItem[];
  onChange: (next: ProductMediaFormItem[]) => void;
  onStateChange?: (state: ProductImageManagerState) => void;
  disabled?: boolean;
  maxImages?: number;
  assetType?: "product" | "combo";
  /**
   * The URL of the image shown on hover, and a way to change it from the tile itself.
   *
   * Optional as a pair, and the control only appears when `onHoverImageChange` is
   * given: combos have no hover image, and a button that could not do anything is worse
   * than no button.
   *
   * It is a URL rather than an item id because that is what the product document
   * stores, and it has to keep matching after a save rewrites the media list.
   */
  hoverImage?: string;
  onHoverImageChange?: (url: string) => void;
};

function createCommittedItem(
  asset: ProductMediaAsset,
  overrides: Partial<ProductMediaFormItem> = {},
): ProductMediaFormItem {
  const fileId = typeof asset.fileId === "string" && asset.fileId.trim() ? asset.fileId.trim() : null;

  return {
    id: overrides.id ?? (fileId ? `media-${fileId}` : createProductMediaId()),
    provider: "imagekit",
    fileId,
    url: asset.url,
    name: asset.name,
    width: asset.width,
    height: asset.height,
    size: asset.size,
    mimeType: asset.mimeType,
    alt: asset.alt ?? "",
    sortOrder: overrides.sortOrder ?? asset.sortOrder ?? 0,
    status: overrides.status ?? (fileId ? "saved" : "legacy"),
    persistence: overrides.persistence ?? "saved",
  };
}

function normalizeCommittedItems(items: ProductMediaFormItem[]): ProductMediaFormItem[] {
  return items.map((item, index) => ({
    ...item,
    provider: "imagekit",
    fileId: typeof item.fileId === "string" && item.fileId.trim() ? item.fileId.trim() : null,
    alt: item.alt ?? "",
    sortOrder: index,
  }));
}

function getDraftErrorMessage(error: unknown): string {
  if (error instanceof ImageOptimizationError) {
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Image processing failed.";
}

function fileSignature(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export const ProductImageManager = forwardRef<ProductImageManagerHandle, ProductImageManagerProps>(
  function ProductImageManager(
    {
      value,
      onChange,
      onStateChange,
      disabled = false,
      maxImages = MAX_PRODUCT_IMAGES,
      assetType = "product",
      hoverImage = "",
      onHoverImageChange,
    },
    ref,
  ) {
    const addInputRef = useRef<HTMLInputElement | null>(null);
    const replaceInputRef = useRef<HTMLInputElement | null>(null);
    const processingQueueRef = useRef<Promise<void>>(Promise.resolve());
    const valueRef = useRef(value);
    const cleanupQueueRef = useRef<Set<string>>(new Set());
    const cancelledDraftsRef = useRef<Set<string>>(new Set());
    const replaceTargetRef = useRef<string | null>(null);

    const [addDrafts, setAddDrafts] = useState<AddDraft[]>([]);
    const [replacementDrafts, setReplacementDrafts] = useState<Record<string, ReplacementDraft>>({});
    const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(null);
    const [notice, setNotice] = useState<{ kind: "error" | "info"; message: string } | null>(null);
    const entityLabel = assetType === "combo" ? "Combo" : "Product";
    const entityLabelLower = entityLabel.toLowerCase();

    useEffect(() => {
      valueRef.current = value;
    }, [value]);

    const occupiedSlots = value.length + addDrafts.length;
    const hasUploadErrors = useMemo(
      () =>
        addDrafts.some((draft) => draft.status === "failed") ||
        Object.values(replacementDrafts).some((draft) => draft.status === "failed"),
      [addDrafts, replacementDrafts],
    );
    const isProcessing = useMemo(
      () =>
        addDrafts.some((draft) => draft.status === "queued" || draft.status === "optimizing" || draft.status === "uploading") ||
        Object.values(replacementDrafts).some(
          (draft) => draft.status === "queued" || draft.status === "optimizing" || draft.status === "uploading",
        ),
      [addDrafts, replacementDrafts],
    );

    useEffect(() => {
      onStateChange?.({ isProcessing, hasUploadErrors });
    }, [hasUploadErrors, isProcessing, onStateChange]);

    useImperativeHandle(ref, () => ({
      async commitSuccessfulSave() {
        const committed = valueRef.current;
        const nextCommitted = committed.map((item) => {
          if (item.persistence === "pending-save") {
            return {
              ...item,
              persistence: "saved" as const,
              status: item.status === "uploaded" ? ("saved" as const) : item.status,
            };
          }

          return item;
        });

        if (nextCommitted !== committed) {
          onChange(normalizeCommittedItems(nextCommitted));
        }

        const cleanupErrors: string[] = [];
        const uniqueFileIds = Array.from(cleanupQueueRef.current);

        // Clear before deleting. A failed ImageKit delete used to stay queued and
        // was retried on EVERY later save, so one orphaned file could make the form
        // slow forever. Losing the retry risks an unused file in ImageKit; waiting
        // on it again would risk the whole save flow.
        cleanupQueueRef.current.clear();

        // Deletes are independent, so run them together instead of one after the
        // other. With several removed/replaced images the old loop took the sum of
        // every ImageKit round trip.
        const cleanupResults = await Promise.allSettled(
          uniqueFileIds.map((fileId) => deleteMediaImage(fileId)),
        );

        for (const result of cleanupResults) {
          if (result.status === "rejected") {
            cleanupErrors.push(getDraftErrorMessage(result.reason));
          }
        }

        return { cleanupErrors };
      },
    }));

    function enqueueProcessing(task: () => Promise<void>) {
      processingQueueRef.current = processingQueueRef.current
        .then(task)
        .catch((error: unknown) => {
          setNotice({ kind: "error", message: getDraftErrorMessage(error) });
        });
    }

    /**
     * Compresses and uploads a selection one file at a time.
     *
     * Sequential on purpose: each `await` releases the previous image's decoded
     * bitmaps and worker before the next decode starts, which is what keeps several
     * 2048x2048 files from exhausting the tab's memory. A failure marks only the
     * card it belongs to and the loop still visits every remaining file.
     */
    async function processSelectionSequentially(drafts: AddDraft[]) {
      for (const draft of drafts) {
        if (cancelledDraftsRef.current.has(draft.id)) {
          continue;
        }

        await processAddDraft(draft);
      }
    }

    async function processAddDraft(draft: AddDraft) {
      if (draft.cancelled || cancelledDraftsRef.current.has(draft.id)) {
        return;
      }

      let failureStage: DraftFailureStage = "compression";

      try {
        setAddDrafts((current) =>
          current.map((item) =>
            item.id === draft.id
              ? { ...item, status: "optimizing", compressedSize: undefined, failureStage: undefined, error: undefined }
              : item,
          ),
        );

        console.log(`Attempting to compress: ${draft.file.name}, size: ${draft.file.size}`);
        const compressedFile = await compressImageFile(draft.file, MAX_COMPRESSED_IMAGE_SIZE_BYTES);
        setAddDrafts((current) =>
          current.map((item) => (item.id === draft.id ? { ...item, compressedSize: compressedFile.size } : item)),
        );
        assertCompressedForUpload(compressedFile, draft.file);

        if (cancelledDraftsRef.current.has(draft.id)) {
          return;
        }

        setAddDrafts((current) =>
          current.map((item) =>
            item.id === draft.id
              ? { ...item, status: "uploading", failureStage: undefined, error: undefined }
              : item,
          ),
        );

        failureStage = "upload";
        console.log(`Uploading optimized file: ${compressedFile.name}, size: ${compressedFile.size}`);
        const uploaded = await uploadMediaImage(compressedFile, assetType);

        if (cancelledDraftsRef.current.has(draft.id)) {
          if (uploaded.fileId) {
            await deleteMediaImage(uploaded.fileId).catch((error) => {
              setNotice({ kind: "error", message: getDraftErrorMessage(error) });
            });
          }
          URL.revokeObjectURL(draft.previewUrl);
          return;
        }

        const currentCommitted = valueRef.current;
        const nextItem = createCommittedItem(
          {
            provider: "imagekit",
            fileId: uploaded.fileId,
            url: uploaded.url ?? draft.previewUrl,
            name: uploaded.name ?? compressedFile.name,
            width: uploaded.width ?? undefined,
            height: uploaded.height ?? undefined,
            size: uploaded.size ?? compressedFile.size,
            mimeType: uploaded.mimeType ?? compressedFile.type,
            alt: "",
            sortOrder: currentCommitted.length,
          },
          {
            status: "uploaded",
            persistence: "pending-save",
          },
        );

        URL.revokeObjectURL(draft.previewUrl);
        onChange(normalizeCommittedItems([...currentCommitted, nextItem]));
        setAddDrafts((current) => current.filter((item) => item.id !== draft.id));
      } catch (error) {
        const message = getDraftErrorMessage(error);
        const actualFailureStage =
          error instanceof ImageOptimizationError ? "compression" : failureStage;
        setAddDrafts((current) =>
          current.map((item) =>
            item.id === draft.id
              ? { ...item, status: "failed", failureStage: actualFailureStage, error: message }
              : item,
          ),
        );
        setNotice({ kind: "error", message });
      }
    }

    async function processReplacementDraft(draft: ReplacementDraft) {
      if (cancelledDraftsRef.current.has(draft.id)) {
        return;
      }

      const target = valueRef.current.find((item) => item.id === draft.targetId);

      if (!target) {
        URL.revokeObjectURL(draft.previewUrl);
        setReplacementDrafts((current) => {
          const next = { ...current };
          delete next[draft.targetId];
          return next;
        });
        return;
      }

      let failureStage: DraftFailureStage = "compression";

      try {
        setReplacementDrafts((current) => ({
          ...current,
          [draft.targetId]: {
            ...draft,
            status: "optimizing",
            compressedSize: undefined,
            failureStage: undefined,
            error: undefined,
          },
        }));

        console.log(`Attempting to compress: ${draft.file.name}, size: ${draft.file.size}`);
        const compressedFile = await compressImageFile(draft.file, MAX_COMPRESSED_IMAGE_SIZE_BYTES);
        setReplacementDrafts((current) => {
          const currentDraft = current[draft.targetId];
          return currentDraft
            ? {
                ...current,
                [draft.targetId]: { ...currentDraft, compressedSize: compressedFile.size },
              }
            : current;
        });
        assertCompressedForUpload(compressedFile, draft.file);

        if (cancelledDraftsRef.current.has(draft.id)) {
          URL.revokeObjectURL(draft.previewUrl);
          return;
        }

        setReplacementDrafts((current) => ({
          ...current,
          [draft.targetId]: { ...draft, status: "uploading", failureStage: undefined, error: undefined },
        }));

        failureStage = "upload";
        console.log(`Uploading optimized file: ${compressedFile.name}, size: ${compressedFile.size}`);
        const uploaded = await uploadMediaImage(compressedFile, assetType);

        if (cancelledDraftsRef.current.has(draft.id)) {
          if (uploaded.fileId) {
            await deleteMediaImage(uploaded.fileId).catch((error) => {
              setNotice({ kind: "error", message: getDraftErrorMessage(error) });
            });
          }
          URL.revokeObjectURL(draft.previewUrl);
          return;
        }

        const nextCommitted = valueRef.current.map((item) => {
          if (item.id !== draft.targetId) {
            return item;
          }

          const oldFileId = typeof item.fileId === "string" && item.fileId.trim() ? item.fileId.trim() : null;
          if (oldFileId) {
            if (item.persistence === "saved") {
              cleanupQueueRef.current.add(oldFileId);
            } else {
              void deleteMediaImage(oldFileId).catch((error) => {
                setNotice({ kind: "error", message: getDraftErrorMessage(error) });
              });
            }
          }

          return {
            ...item,
            fileId: uploaded.fileId ?? null,
            url: uploaded.url ?? item.url,
            name: uploaded.name ?? compressedFile.name,
            width: uploaded.width ?? undefined,
            height: uploaded.height ?? undefined,
            size: uploaded.size ?? compressedFile.size,
            mimeType: uploaded.mimeType ?? compressedFile.type,
            status: "uploaded" as const,
            persistence: "pending-save" as const,
          };
        });

        URL.revokeObjectURL(draft.previewUrl);
        onChange(normalizeCommittedItems(nextCommitted));
        setReplacementDrafts((current) => {
          const next = { ...current };
          delete next[draft.targetId];
          return next;
        });
      } catch (error) {
        const message = getDraftErrorMessage(error);
        const actualFailureStage =
          error instanceof ImageOptimizationError ? "compression" : failureStage;
        setReplacementDrafts((current) => ({
          ...current,
          [draft.targetId]: { ...draft, status: "failed", failureStage: actualFailureStage, error: message },
        }));
        setNotice({ kind: "error", message });
      }
    }

    function startAddSelection(files: File[]) {
      if (disabled) return;
      setNotice(null);

      const remaining = Math.max(maxImages - occupiedSlots, 0);
      if (remaining <= 0) {
        setNotice({
          kind: "error",
          message: `You can upload up to ${maxImages} ${entityLabelLower} images.`,
        });
        return;
      }

      const tooLargeFiles = files.filter((file) => file.size > MAX_IMAGE_INPUT_SIZE_BYTES);
      const eligibleFiles = files.filter((file) => file.size <= MAX_IMAGE_INPUT_SIZE_BYTES);
      const uniqueFiles = eligibleFiles.filter((file, index, all) => {
        const signature = fileSignature(file);
        const duplicateInBatch = all.findIndex((candidate) => fileSignature(candidate) === signature) !== index;
        if (duplicateInBatch) return false;

        const alreadyPending = addDrafts.some((draft) => fileSignature(draft.file) === signature);
        if (alreadyPending) return false;

        return true;
      });

      const selectedFiles = uniqueFiles.slice(0, remaining);

      const notices: string[] = [];
      if (tooLargeFiles.length > 0) {
        notices.push(
          `${tooLargeFiles.length} image${tooLargeFiles.length === 1 ? "" : "s"} exceeded the 5 MB limit and were not added.`,
        );
      }
      if (uniqueFiles.length > selectedFiles.length) {
        notices.push(`Only ${remaining} more image${remaining === 1 ? "" : "s"} can be added right now.`);
      }
      if (notices.length > 0) {
        setNotice({
          kind: "error",
          message: notices.join(" "),
        });
      }

      const drafts = selectedFiles.map((file) => ({
        id: createProductMediaId(),
        file,
        previewUrl: URL.createObjectURL(file),
        status: "queued" as const,
      }));

      setAddDrafts((current) => [...current, ...drafts]);
      enqueueProcessing(() => processSelectionSequentially(drafts));
    }

    function startReplacement(targetId: string, file: File) {
      if (disabled) return;
      setNotice(null);

      if (file.size > MAX_IMAGE_INPUT_SIZE_BYTES) {
        setNotice({ kind: "error", message: "Images must be 5 MB or smaller." });
        return;
      }

      const existing = valueRef.current.find((item) => item.id === targetId);
      if (!existing) {
        return;
      }

      const draft: ReplacementDraft = {
        id: createProductMediaId(),
        targetId,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "queued",
      };

      setReplacementDrafts((current) => ({
        ...current,
        [targetId]: draft,
      }));
      enqueueProcessing(() => processReplacementDraft(draft));
    }

    function removeCommittedImage(itemId: string) {
      const target = valueRef.current.find((item) => item.id === itemId);
      if (!target) {
        return;
      }

      const fileId = typeof target.fileId === "string" && target.fileId.trim() ? target.fileId.trim() : null;
      if (fileId) {
        if (target.persistence === "saved") {
          cleanupQueueRef.current.add(fileId);
        } else {
          void deleteMediaImage(fileId).catch((error) => {
            setNotice({ kind: "error", message: getDraftErrorMessage(error) });
          });
        }
      }

      onChange(normalizeCommittedItems(valueRef.current.filter((item) => item.id !== itemId)));
    }

    function requestRemoveCommittedImage(itemId: string) {
      const target = valueRef.current.find((item) => item.id === itemId);
      if (!target || replacementDrafts[itemId]) {
        return;
      }

      setPendingRemoval({ itemId });
    }

    function confirmRemoveCommittedImage() {
      if (!pendingRemoval) {
        return;
      }

      removeCommittedImage(pendingRemoval.itemId);
      setPendingRemoval(null);
    }

    const pendingRemovalItem = pendingRemoval
      ? valueRef.current.find((item) => item.id === pendingRemoval.itemId) ?? null
      : null;
    const pendingRemovalDescription = pendingRemovalItem
      ? pendingRemovalItem.persistence === "saved"
        ? "This image will be removed from this item. For saved images, the file will be permanently deleted after you save your changes."
        : "This image has not been saved yet. Removing it will delete the uploaded file."
      : "This image will be removed from this item.";

    function moveCommittedImage(itemId: string, delta: number) {
      const current = valueRef.current;
      const index = current.findIndex((item) => item.id === itemId);
      if (index < 0) return;

      const nextIndex = index + delta;
      if (nextIndex < 0 || nextIndex >= current.length) return;

      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(nextIndex, 0, item);
      onChange(normalizeCommittedItems(next));
    }

    function setAsMain(itemId: string) {
      const current = valueRef.current;
      const index = current.findIndex((item) => item.id === itemId);
      if (index <= 0) return;

      const next = [...current];
      const [item] = next.splice(index, 1);
      next.unshift(item);
      onChange(normalizeCommittedItems(next));
    }

    function updateAltText(itemId: string, alt: string) {
      onChange(
        normalizeCommittedItems(
          valueRef.current.map((item) => (item.id === itemId ? { ...item, alt } : item)),
        ),
      );
    }

    function retryDraftAdd(draftId: string) {
      const draft = addDrafts.find((item) => item.id === draftId);
      if (!draft) return;
      setNotice(null);

      setAddDrafts((current) =>
        current.map((item) =>
          item.id === draftId
            ? { ...item, status: "queued", compressedSize: undefined, failureStage: undefined, error: undefined }
            : item,
        ),
      );
      enqueueProcessing(() =>
        processAddDraft({
          ...draft,
          status: "queued",
          compressedSize: undefined,
          failureStage: undefined,
          error: undefined,
        }),
      );
    }

    function retryReplacement(targetId: string) {
      const draft = replacementDrafts[targetId];
      if (!draft) return;
      setNotice(null);

      setReplacementDrafts((current) => ({
        ...current,
        [targetId]: { ...draft, status: "queued", compressedSize: undefined, failureStage: undefined, error: undefined },
      }));
      enqueueProcessing(() =>
        processReplacementDraft({
          ...draft,
          status: "queued",
          compressedSize: undefined,
          failureStage: undefined,
          error: undefined,
        }),
      );
    }

    function removeDraftById(draftId: string) {
      const draft = addDrafts.find((item) => item.id === draftId);
      if (draft) {
        cancelledDraftsRef.current.add(draft.id);
        URL.revokeObjectURL(draft.previewUrl);
        setAddDrafts((current) => current.filter((item) => item.id !== draftId));
        return;
      }

      const replacement = Object.values(replacementDrafts).find((item) => item.id === draftId);
      if (replacement) {
        cancelledDraftsRef.current.add(replacement.id);
        URL.revokeObjectURL(replacement.previewUrl);
        setReplacementDrafts((current) => {
          const next = { ...current };
          delete next[replacement.targetId];
          return next;
        });
      }
    }

    const committedCountLabel = `${value.length}/${maxImages}`;

    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">{entityLabel} Images</h3>
                <Badge variant="outline">{committedCountLabel}</Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Upload up to {maxImages} images. The first image is used as the main customer-facing image.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addInputRef.current?.click()}
                disabled={disabled || occupiedSlots >= maxImages}
              >
                <Plus className="h-4 w-4" />
                Add images
              </Button>
            </div>
          </div>

          {notice ? (
            <div
              className={cn(
                "flex items-start gap-2 rounded-xl px-3 py-2 text-sm",
                notice.kind === "error"
                  ? "border border-[#eadfc8] bg-[#f7f7f5] text-[#b76e00]"
                  : "border border-border bg-muted/40 text-muted-foreground",
              )}
            >
              {notice.kind === "error" ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <ImageIcon className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{notice.message}</span>
            </div>
          ) : null}
        </div>

        <input
          ref={addInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (!files.length) return;
            startAddSelection(files);
          }}
        />

        <input
          ref={replaceInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file || !replaceTargetRef.current) return;
            startReplacement(replaceTargetRef.current, file);
            replaceTargetRef.current = null;
          }}
        />

        {value.length === 0 && addDrafts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-sm text-muted-foreground">
            No {entityLabelLower} images yet.
          </div>
        ) : null}

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {value.map((item, index) => {
            const replacementDraft = replacementDrafts[item.id];
            const isMain = index === 0;
            const hasReplacement = Boolean(replacementDraft);
            const isHover = Boolean(hoverImage) && item.url === hoverImage;

            return (
              <article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                <div className="relative aspect-square bg-muted/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={item.alt || `Product image ${index + 1}`}
                    className={cn("h-full w-full object-cover", hasReplacement && "opacity-80")}
                  />
                  {hasReplacement ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/75 backdrop-blur-[1px]">
                      <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Replacing...
                      </div>
                    </div>
                  ) : null}
                  <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                    <Badge variant="default">{formatStatusLabel(item.status, item.persistence)}</Badge>
                    {isMain ? <Badge variant="secondary">Main</Badge> : null}
                    {isHover ? <Badge variant="outline">Hover</Badge> : null}
                  </div>
                </div>

                <div className="space-y-3 p-4">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-foreground">
                      {item.name ?? `Image ${index + 1}`}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDimensions(item.width, item.height)} - {formatBytes(item.size)}
                    </div>
                    {replacementDraft ? (
                      <div className="text-xs text-muted-foreground">
                        Replacement:{" "}
                        {replacementDraft.compressedSize === undefined
                          ? formatBytes(replacementDraft.file.size)
                          : `${formatBytes(replacementDraft.compressedSize)} (Optimized)`}
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                      Alt text
                    </label>
                    <Input
                      value={item.alt ?? ""}
                      onChange={(event) => updateAltText(item.id, event.target.value)}
                      placeholder="Optional alt text"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        replaceTargetRef.current = item.id;
                        replaceInputRef.current?.click();
                      }}
                      disabled={disabled || Boolean(replacementDraft)}
                    >
                      <PencilLine className="h-4 w-4" />
                      Replace
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => moveCommittedImage(item.id, -1)}
                      disabled={disabled || index === 0 || Boolean(replacementDraft)}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Move left
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => moveCommittedImage(item.id, 1)}
                      disabled={disabled || index === value.length - 1 || Boolean(replacementDraft)}
                    >
                      <ArrowRight className="h-4 w-4" />
                      Move right
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setAsMain(item.id)}
                      disabled={disabled || isMain || Boolean(replacementDraft)}
                    >
                      <Star className="h-4 w-4" />
                      Set as main
                    </Button>
                    {onHoverImageChange ? (
                      <Button
                        type="button"
                        variant={isHover ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => onHoverImageChange(isHover ? "" : item.url)}
                        disabled={disabled || Boolean(replacementDraft)}
                      >
                        <MousePointer2 className="h-4 w-4" />
                        {isHover ? "Clear hover" : "Set as hover"}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => requestRemoveCommittedImage(item.id)}
                      disabled={disabled || Boolean(replacementDraft)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </Button>
                  </div>

                  {replacementDraft?.status === "failed" ? (
                    <div className="rounded-xl border border-[#eadfc8] bg-[#f7f7f5] px-3 py-2 text-sm text-[#b76e00]">
                      <div className="font-medium">
                        {replacementDraft.failureStage === "compression" ? "Failed to compress - file too large" : "Replacement failed"}
                      </div>
                      <p className="mt-1 text-xs">{replacementDraft.error}</p>
                      <div className="mt-3 flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => retryReplacement(item.id)}
                        >
                          <RefreshCw className="h-4 w-4" />
                          Retry
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => removeDraftById(replacementDraft.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}

          {addDrafts.map((draft) => {
            const isFailed = draft.status === "failed";
            const displayedSize =
              draft.compressedSize === undefined
                ? formatBytes(draft.file.size)
                : `${formatBytes(draft.compressedSize)} (Optimized)`;
            return (
              <article key={draft.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                <div className="relative aspect-square bg-muted/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={draft.previewUrl} alt={draft.file.name} className="h-full w-full object-cover" />
                  <div className="absolute left-3 top-3">
                    <Badge variant={isFailed ? "outline" : "default"}>
                      {draft.status === "failed"
                        ? draft.failureStage === "compression"
                          ? "Failed to compress - file too large"
                          : "Upload failed"
                        : draft.status === "uploading"
                          ? "Uploading..."
                          : draft.status === "optimizing"
                            ? "Compressing..."
                            : "Queued"}
                    </Badge>
                  </div>
                  {draft.status === "optimizing" || draft.status === "uploading" ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/55">
                      <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {draft.status === "optimizing" ? "Compressing image..." : "Uploading..."}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="space-y-3 p-4">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-foreground">{draft.file.name}</div>
                    <div className="text-xs text-muted-foreground">{displayedSize}</div>
                  </div>

                  {isFailed ? (
                    <div className="rounded-xl border border-[#eadfc8] bg-[#f7f7f5] px-3 py-2 text-sm text-[#b76e00]">
                      <div className="font-medium">
                        {draft.failureStage === "compression" ? "Failed to compress - file too large" : "Upload failed"}
                      </div>
                      <p className="mt-1 text-xs">{draft.error}</p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                      {draft.status === "queued"
                        ? "Waiting for earlier images in the upload queue."
                        : draft.status === "optimizing"
                          ? "Compressing this image in the browser."
                          : "Compression complete. Uploading this image."}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {isFailed ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => retryDraftAdd(draft.id)}
                      >
                        <RefreshCw className="h-4 w-4" />
                        Retry
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeDraftById(draft.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="rounded-2xl border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <MoveHorizontal className="h-4 w-4" />
            Reorder with the move buttons. The first image stays the customer-facing main image.
          </div>
        </div>

        <ConfirmDialog
          open={Boolean(pendingRemoval)}
          title="Remove image?"
          description={pendingRemovalDescription}
          confirmLabel="Remove Image"
          loadingLabel="Removing..."
          confirmVariant="destructive"
          onConfirm={confirmRemoveCommittedImage}
          onCancel={() => setPendingRemoval(null)}
        />
      </div>
    );
  },
);
