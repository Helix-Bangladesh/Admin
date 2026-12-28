"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  ImageOff,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { AdminAlert, AdminField, AdminPage, AdminSelect } from "@/components/admin-ui";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ImageUploadField } from "@/components/image-upload-field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useCategoryBanners,
  useCreateCategoryBanner,
  useDeleteCategoryBanner,
  useUpdateCategoryBanner,
} from "@/hooks/use-category-banners";
import { addAdminToast } from "@/lib/admin-toast";
import { useAdminCategories } from "@/hooks/use-categories";
import { formatApiError } from "@/lib/api-errors";
import type { CategoryBanner } from "@/lib/types/category-banner";
import { cn } from "@/lib/utils";

type CategoryOption = { value: string; label: string };

const URL_HELP = "https://… , or a site path such as /banners/cables-sample.svg";

function isSafeUrl(value: string): boolean {
  const url = value.trim();

  if (url === "") return true;
  if (url.startsWith("https://")) return true;

  return url.startsWith("/") && url[1] !== "/" && url[1] !== "\\";
}

function categoryLabel(slug: string, options: CategoryOption[]): string {
  return options.find((option) => option.value === slug)?.label ?? slug;
}

function BannerThumb({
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
          "flex items-center justify-center rounded-lg border border-[#e8e8e5] bg-[#efefec] text-[#c9c9c4]",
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
      alt={altText?.trim() || "Category banner preview"}
      className={cn("rounded-lg border border-[#e8e8e5] bg-[#efefec] object-contain", className)}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function CategoryBannersPage() {
  const { data, isLoading, isError, error, refetch } = useCategoryBanners();
  const { data: categoryData } = useAdminCategories();
  const categoryOptions = useMemo<CategoryOption[]>(
    () =>
      (categoryData ?? [])
        .filter((category) => category.isActive)
        .map((category) => ({ value: category.slug, label: category.name })),
    [categoryData],
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryBanner | null>(null);

  const banners = data ?? [];

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (banner: CategoryBanner) => {
    setEditing(banner);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  return (
    <AdminPage>
      <PageHeader
        title="Category Banners"
        description="The hero banner shown above each category's products on the homepage. One banner per category; upload the finished artwork."
        action={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden />
            Add Banner
          </Button>
        }
      />

      {formOpen ? (
        <BannerForm key={editing?.id ?? "new"} banner={editing} options={categoryOptions} onClose={closeForm} />
      ) : null}

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading category banners...
          </CardContent>
        </Card>
      ) : isError ? (
        <AdminAlert title="Unable to load category banners">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error?.message || "The category-banner API returned an error."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Retry
            </Button>
          </div>
        </AdminAlert>
      ) : (
        <BannerList banners={banners} options={categoryOptions} onEdit={openEdit} />
      )}
    </AdminPage>
  );
}

function BannerForm({
  banner,
  options,
  onClose,
}: {
  banner: CategoryBanner | null;
  options: CategoryOption[];
  onClose: () => void;
}) {
  const createBanner = useCreateCategoryBanner();
  const updateBanner = useUpdateCategoryBanner();

  const [categorySlug, setCategorySlug] = useState(banner?.categorySlug ?? options[0]?.value ?? "");
  const [imageUrl, setImageUrl] = useState(banner?.imageUrl ?? "");
  const [targetUrl, setTargetUrl] = useState(banner?.targetUrl ?? "");
  const [altText, setAltText] = useState(banner?.altText ?? "");
  const [isActive, setIsActive] = useState(banner?.isActive ?? true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSaving = createBanner.isPending || updateBanner.isPending;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (isUploading) {
      setError("Wait for the upload to finish before saving.");
      return;
    }

    if (!categorySlug) {
      setError("Add a category first, then attach a banner to it.");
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

    if (!isSafeUrl(targetUrl)) {
      setError(`Target URL must be ${URL_HELP}`);
      return;
    }

    const payload = {
      categorySlug,
      imageUrl: imageUrl.trim(),
      targetUrl: targetUrl.trim() || undefined,
      altText: altText.trim() || undefined,
      isActive,
    };

    try {
      if (banner) {
        await updateBanner.mutateAsync({ id: banner.id, payload });
        addAdminToast("Category banner updated");
      } else {
        await createBanner.mutateAsync(payload);
        addAdminToast("Category banner created");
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
            <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#55555b]">
              {banner ? "Edit banner" : "New banner"}
            </h2>
            <p className="mt-1 text-sm text-[#55555b]">
              Upload the wide artwork shown below the category heading. A wide strip around 1200 × 220 px works best; the image keeps its own aspect ratio on phone and laptop.
            </p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Close form">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <AdminField label="Category">
            <AdminSelect
              value={categorySlug}
              onChange={(event) => setCategorySlug(event.target.value)}
              disabled={options.length === 0}
            >
              {options.length === 0 ? (
                <option value="">Add a category first</option>
              ) : (
                options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))
              )}
            </AdminSelect>
            <p className="text-xs text-[#79797f]">The homepage section this banner appears above.</p>
          </AdminField>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[#0b0b0c]">Banner Image</label>
            <ImageUploadField
              value={imageUrl}
              onChange={setImageUrl}
              assetType="category-banner"
              uploadLabel="Upload banner"
              replaceLabel="Replace banner"
              previewClassName="w-full max-w-sm"
              previewImageClassName="object-contain"
              onUploadingChange={setIsUploading}
              helpText="JPEG, PNG or WebP, up to 5MB. The image is compressed to 1MB or less before upload."
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <AdminField label="Target URL">
              <Input
                value={targetUrl}
                onChange={(event) => setTargetUrl(event.target.value)}
                placeholder="/shop?category=cables"
              />
              <p className="text-xs text-[#79797f]">Optional. Empty opens the category&apos;s shop page.</p>
            </AdminField>

            <AdminField label="Alt Text">
              <Input
                value={altText}
                onChange={(event) => setAltText(event.target.value)}
                placeholder="Helix charging cables banner"
                maxLength={200}
              />
              <p className="text-xs text-[#79797f]">Optional. Read by screen readers and search engines.</p>
            </AdminField>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[#0b0b0c]">Is Active</label>
            <label className="flex h-10 w-fit cursor-pointer items-center gap-3 rounded-md border border-[#e8e8e5] bg-white px-3 text-sm text-[#0b0b0c]">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="h-4 w-4 accent-[#e5161d]"
              />
              Show this banner on the homepage
            </label>
          </div>

          {error ? <AdminAlert title="Could not save the banner">{error}</AdminAlert> : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={isSaving || isUploading}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {banner ? "Save Changes" : "Create Banner"}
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

function BannerList({
  banners,
  options,
  onEdit,
}: {
  banners: CategoryBanner[];
  options: CategoryOption[];
  onEdit: (banner: CategoryBanner) => void;
}) {
  const updateBanner = useUpdateCategoryBanner();
  const deleteBanner = useDeleteCategoryBanner();
  const [pendingDelete, setPendingDelete] = useState<CategoryBanner | null>(null);

  function toggleActive(banner: CategoryBanner) {
    updateBanner.mutate(
      { id: banner.id, payload: { isActive: !banner.isActive } },
      { onError: (mutationError) => addAdminToast(formatApiError(mutationError), "error") },
    );
  }

  async function confirmDelete() {
    if (!pendingDelete) return;

    try {
      await deleteBanner.mutateAsync(pendingDelete.id);
      addAdminToast("Category banner deleted");
    } catch (mutationError) {
      addAdminToast(formatApiError(mutationError), "error");
    } finally {
      setPendingDelete(null);
    }
  }

  if (banners.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-2 text-sm text-[#55555b]">
          <p className="font-medium text-[#0b0b0c]">No category banners yet</p>
          <p>Add a banner for each category to show a wide hero image above its products on the homepage.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {banners.map((banner) => (
          <Card key={banner.id}>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <BannerThumb
                imageUrl={banner.imageUrl}
                altText={banner.altText}
                className="aspect-[1440/400] w-full shrink-0 sm:w-44"
              />

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#efefec] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#55555b]">
                    {categoryLabel(banner.categorySlug, options)}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em]",
                      banner.isActive
                        ? "bg-[#e6f4ec] text-[#178046]"
                        : "bg-[#efefec] text-[#79797f]",
                    )}
                  >
                    {banner.isActive ? "Active" : "Hidden"}
                  </span>
                </div>
                <p className="truncate text-sm font-medium text-[#0b0b0c]" title={banner.imageUrl}>
                  {banner.altText || banner.imageUrl}
                </p>
                <p className="truncate text-xs text-[#55555b]">
                  → {banner.targetUrl || `/shop?category=${banner.categorySlug}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={banner.isActive}
                  aria-label={`${banner.isActive ? "Hide" : "Show"} ${categoryLabel(banner.categorySlug, options)} banner`}
                  onClick={() => toggleActive(banner)}
                  disabled={updateBanner.isPending}
                  className={cn(
                    "relative mx-1 h-6 w-11 shrink-0 rounded-full transition-colors",
                    banner.isActive ? "bg-[#178046]" : "bg-[#e8e8e5]",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                      banner.isActive ? "translate-x-[22px]" : "translate-x-0.5",
                    )}
                  />
                </button>

                <Button type="button" variant="outline" size="sm" onClick={() => onEdit(banner)}>
                  <Pencil className="h-4 w-4" aria-hidden />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2 text-[#b90f15] hover:bg-[#fef3f3] hover:text-[#b90f15]"
                  onClick={() => setPendingDelete(banner)}
                  aria-label={`Delete ${categoryLabel(banner.categorySlug, options)} banner`}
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
        title="Delete category banner"
        description={
          pendingDelete
            ? `This removes the banner for ${categoryLabel(pendingDelete.categorySlug, options)}. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete banner"
        confirmVariant="destructive"
        isLoading={deleteBanner.isPending}
        loadingLabel="Deleting…"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
