"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ImageOff,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { AdminAlert, AdminField, AdminPage } from "@/components/admin-ui";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ImageUploadField } from "@/components/image-upload-field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useCreateHeroSlide,
  useDeleteHeroSlide,
  useHeroSlides,
  useReorderHeroSlides,
  useUpdateHeroSlide,
} from "@/hooks/use-hero-slides";
import { addAdminToast } from "@/lib/admin-toast";
import { formatApiError } from "@/lib/api-errors";
import type { HeroSlide } from "@/lib/types/hero-slide";
import { cn } from "@/lib/utils";

const URL_HELP = "https://… , or a site path such as /slider/banner.png";

/**
 * Mirrors `safeUrlSchema` on the API: an `https://` URL or a site-relative path.
 * Checking here only saves a round trip — the server is still the authority.
 */
function isSafeUrl(value: string): boolean {
  const url = value.trim();

  if (url === "") return false;
  if (url.startsWith("https://")) return true;

  return url.startsWith("/") && url[1] !== "/" && url[1] !== "\\";
}

/**
 * A poster preview.
 *
 * A plain `<img>` on purpose: these URLs are admin-supplied and can point at any
 * host, while `next/image` refuses anything missing from `images.remotePatterns`
 * in `next.config.ts`.
 */
function SlideThumb({
  imageUrl,
  altText,
  className,
}: {
  imageUrl: string;
  altText?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-lg border border-line bg-surface-muted text-ink-ghost-2",
          className,
        )}
      >
        <ImageOff className="h-5 w-5" aria-hidden />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageUrl}
      alt={altText?.trim() || "Hero slide preview"}
      className={cn("rounded-lg border border-line bg-surface-muted object-cover", className)}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function HeroSlidesPage() {
  const { data, isLoading, isError, error, refetch } = useHeroSlides();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HeroSlide | null>(null);

  const slides = data ?? [];

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (slide: HeroSlide) => {
    setEditing(slide);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  return (
    <AdminPage>
      <PageHeader
        title="Hero Slider"
        description="The homepage banner rotation. Each slide is a finished poster image plus the link it opens — the artwork carries its own headline and button."
        action={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden />
            Add New Slide
          </Button>
        }
      />

      {formOpen ? (
        // Remounted per slide (`key`) so the fields reset between edits.
        <HeroSlideForm key={editing?.id ?? "new"} slide={editing} onClose={closeForm} />
      ) : null}

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center gap-2 text-sm text-ink-soft">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading hero slides...
          </CardContent>
        </Card>
      ) : isError ? (
        <AdminAlert title="Unable to load hero slides">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error?.message || "The hero-slide API returned an error."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Retry
            </Button>
          </div>
        </AdminAlert>
      ) : (
        <HeroSlideList slides={slides} onEdit={openEdit} />
      )}
    </AdminPage>
  );
}

/* ─────────────────────────────── the form ─────────────────────────────── */

function HeroSlideForm({ slide, onClose }: { slide: HeroSlide | null; onClose: () => void }) {
  const createSlide = useCreateHeroSlide();
  const updateSlide = useUpdateHeroSlide();

  const [imageUrl, setImageUrl] = useState(slide?.imageUrl ?? "");
  const [mobileImageUrl, setMobileImageUrl] = useState(slide?.mobileImageUrl ?? "");
  const [targetUrl, setTargetUrl] = useState(slide?.targetUrl ?? "");
  const [altText, setAltText] = useState(slide?.altText ?? "");
  const [order, setOrder] = useState(slide ? String(slide.order) : "");
  const [isActive, setIsActive] = useState(slide?.isActive ?? true);
  const [isUploading, setIsUploading] = useState(false);
  const [isMobileUploading, setIsMobileUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSaving = createSlide.isPending || updateSlide.isPending;
  const isUploadingAny = isUploading || isMobileUploading;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (isUploadingAny) {
      setError("Wait for the upload to finish before saving.");
      return;
    }

    if (imageUrl.trim() === "") {
      setError("Upload a banner image before saving.");
      return;
    }

    if (!isSafeUrl(imageUrl)) {
      setError(`Image URL must be ${URL_HELP}`);
      return;
    }

    if (mobileImageUrl.trim() !== "" && !isSafeUrl(mobileImageUrl)) {
      setError(`Mobile image URL must be ${URL_HELP}`);
      return;
    }

    if (!isSafeUrl(targetUrl)) {
      setError(`Target URL must be ${URL_HELP}`);
      return;
    }

    if (order.trim() !== "" && (!Number.isInteger(Number(order)) || Number(order) < 0)) {
      setError("Order must be a non-negative whole number.");
      return;
    }

    const payload = {
      imageUrl: imageUrl.trim(),
      // Always sent: an empty string is how an existing mobile override is cleared.
      mobileImageUrl: mobileImageUrl.trim(),
      targetUrl: targetUrl.trim(),
      altText: altText.trim() || undefined,
      isActive,
      ...(order.trim() === "" ? {} : { order: Number(order) }),
    };

    try {
      if (slide) {
        await updateSlide.mutateAsync({ id: slide.id, payload });
        addAdminToast("Hero slide updated");
      } else {
        await createSlide.mutateAsync(payload);
        addAdminToast("Hero slide created");
      }

      onClose();
    } catch (mutationError) {
      setError(formatApiError(mutationError));
    }
  }

  return (
    <Card>
      <CardContent className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-ink-soft">
              {slide ? "Edit slide" : "New slide"}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Upload the finished poster, then choose the page a click should open. No text is
              added by the site.
            </p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Close form">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">Desktop banner</label>
              <ImageUploadField
                value={imageUrl}
                onChange={setImageUrl}
                assetType="hero-slide"
                uploadLabel="Upload desktop banner"
                replaceLabel="Replace desktop banner"
                previewClassName="aspect-[12/5] w-full max-w-md"
                previewImageClassName="object-cover"
                onUploadingChange={setIsUploading}
                helpText="Recommended 1440 × 600 px (12:5). JPEG, PNG, WebP or AVIF, up to 5MB. Shown on screens 768px and wider."
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">
                Mobile banner <span className="ml-1 text-xs font-normal text-ink-muted">optional</span>
              </label>
              <ImageUploadField
                value={mobileImageUrl}
                onChange={setMobileImageUrl}
                assetType="hero-slide"
                uploadLabel="Upload mobile banner"
                replaceLabel="Replace mobile banner"
                previewClassName="aspect-[3/2] w-full max-w-[280px]"
                previewImageClassName="object-cover"
                onUploadingChange={setIsMobileUploading}
                helpText="Recommended 1080 × 720 px (3:2). Dedicated mobile artwork is shown below 768px. Leave empty to reuse the desktop banner on mobile."
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <AdminField label="Target URL">
              <Input
                value={targetUrl}
                onChange={(event) => setTargetUrl(event.target.value)}
                placeholder="/shop?category=cables"
                required
              />
              <p className="text-xs text-ink-muted">Where a click on the poster goes.</p>
            </AdminField>

            <AdminField label="Alt Text">
              <Input
                value={altText}
                onChange={(event) => setAltText(event.target.value)}
                placeholder="Helix Cables banner"
                maxLength={200}
              />
              <p className="text-xs text-ink-muted">Optional. Read by screen readers and search engines.</p>
            </AdminField>

            <AdminField label="Order">
              <Input
                type="number"
                min="0"
                step="1"
                value={order}
                onChange={(event) => setOrder(event.target.value)}
                placeholder="Auto (end of list)"
              />
              <p className="text-xs text-ink-muted">Lower numbers show first.</p>
            </AdminField>

            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">Is Active</label>
              <label className="admin-glass-thin flex h-10 cursor-pointer items-center gap-3 rounded-[14px] px-3 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(event) => setIsActive(event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Show this slide on the homepage
              </label>
            </div>
          </div>

          {error ? <AdminAlert title="Could not save the slide">{error}</AdminAlert> : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={isSaving || isUploadingAny}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {slide ? "Save Changes" : "Create Slide"}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

/* ─────────────────────────────── the list ─────────────────────────────── */

function HeroSlideList({
  slides,
  onEdit,
}: {
  slides: HeroSlide[];
  onEdit: (slide: HeroSlide) => void;
}) {
  const updateSlide = useUpdateHeroSlide();
  const deleteSlide = useDeleteHeroSlide();
  const reorderSlides = useReorderHeroSlides();
  const [pendingDelete, setPendingDelete] = useState<HeroSlide | null>(null);

  function move(index: number, offset: number) {
    const target = index + offset;
    if (target < 0 || target >= slides.length) return;

    const next = [...slides];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);

    reorderSlides.mutate(next, {
      onError: (mutationError) => addAdminToast(formatApiError(mutationError), "error"),
    });
  }

  function toggleActive(slide: HeroSlide) {
    updateSlide.mutate(
      { id: slide.id, payload: { isActive: !slide.isActive } },
      { onError: (mutationError) => addAdminToast(formatApiError(mutationError), "error") },
    );
  }

  async function confirmDelete() {
    if (!pendingDelete) return;

    try {
      await deleteSlide.mutateAsync(pendingDelete.id);
      addAdminToast("Hero slide deleted");
    } catch (mutationError) {
      addAdminToast(formatApiError(mutationError), "error");
    } finally {
      setPendingDelete(null);
    }
  }

  if (slides.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-2 text-sm text-ink-soft">
          <p className="font-medium text-ink">No hero slides yet</p>
          <p>The homepage falls back to its static banner until the first slide is added.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {slides.map((slide, index) => (
          <Card key={slide.id}>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-start">
                <SlideThumb
                  imageUrl={slide.imageUrl}
                  altText={slide.altText}
                  className="aspect-[12/5] w-full sm:w-44"
                />
                {slide.mobileImageUrl ? (
                  <SlideThumb
                    imageUrl={slide.mobileImageUrl}
                    altText={slide.altText || "Hero slide mobile preview"}
                    className="aspect-[3/2] w-28 sm:w-24"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                    #{index + 1}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em]",
                      slide.isActive
                        ? "bg-success-soft text-success"
                        : "bg-surface-muted text-ink-muted",
                    )}
                  >
                    {slide.isActive ? "Active" : "Hidden"}
                  </span>
                </div>
                <p className="truncate text-sm font-medium text-ink" title={slide.imageUrl}>
                  {slide.altText || slide.imageUrl}
                </p>
                <p className="truncate text-xs text-ink-soft" title={slide.targetUrl}>
                  → {slide.targetUrl}
                </p>
                <p className="text-xs text-ink-muted">
                  {slide.mobileImageUrl
                    ? "Desktop + dedicated mobile artwork"
                    : "Desktop artwork is reused on mobile"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2"
                  onClick={() => move(index, -1)}
                  disabled={index === 0 || reorderSlides.isPending}
                  aria-label={`Move slide ${index + 1} up`}
                  title="Move up"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2"
                  onClick={() => move(index, 1)}
                  disabled={index === slides.length - 1 || reorderSlides.isPending}
                  aria-label={`Move slide ${index + 1} down`}
                  title="Move down"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden />
                </Button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={slide.isActive}
                  aria-label={`${slide.isActive ? "Hide" : "Show"} slide ${index + 1}`}
                  onClick={() => toggleActive(slide)}
                  disabled={updateSlide.isPending}
                  className={cn(
                    "relative mx-1 h-6 w-11 shrink-0 rounded-full transition-colors",
                    slide.isActive ? "bg-success" : "bg-line",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                      slide.isActive ? "translate-x-[22px]" : "translate-x-0.5",
                    )}
                  />
                </button>

                <Button type="button" variant="outline" size="sm" onClick={() => onEdit(slide)}>
                  <Pencil className="h-4 w-4" aria-hidden />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2 text-accent-dark hover:bg-accent-pale hover:text-accent-dark"
                  onClick={() => setPendingDelete(slide)}
                  aria-label={`Delete slide ${index + 1}`}
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete hero slide"
        description={
          pendingDelete
            ? `This removes the slide pointing at ${pendingDelete.targetUrl}. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete slide"
        confirmVariant="destructive"
        isLoading={deleteSlide.isPending}
        loadingLabel="Deleting…"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
