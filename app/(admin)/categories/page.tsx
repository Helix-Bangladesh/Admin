"use client";

import { useMemo, useState } from "react";
import { LayoutGrid, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { AdminAlert, AdminField, AdminPage } from "@/components/admin-ui";
import { HelixMark } from "@/components/helix-logo";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ImageUploadField } from "@/components/image-upload-field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useAdminCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "@/hooks/use-categories";
import { addAdminToast } from "@/lib/admin-toast";
import { formatApiError } from "@/lib/api-errors";
import type { Category, CategoryInput } from "@/lib/types/category";

type FormState = {
  id: string | null;
  name: string;
  imageUrl: string;
  imageAlt: string;
  order: string;
  isActive: boolean;
};

const emptyForm = (order: number): FormState => ({
  id: null,
  name: "",
  imageUrl: "",
  imageAlt: "",
  order: String(order),
  isActive: true,
});

export default function CategoriesPage() {
  const { data, isLoading, isError, error, refetch } = useAdminCategories();
  const categories = useMemo(() => data ?? [], [data]);
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const nextOrder = categories.length
    ? Math.max(...categories.map((category) => category.order)) + 1
    : 0;
  const saving = createCategory.isPending || updateCategory.isPending;

  function openCreate() {
    setFormError(null);
    setActionError(null);
    setForm(emptyForm(nextOrder));
  }

  function openEdit(category: Category) {
    setFormError(null);
    setActionError(null);
    setForm({
      id: category.id,
      name: category.name,
      imageUrl: category.imageUrl ?? "",
      imageAlt: category.imageAlt ?? "",
      order: String(category.order),
      isActive: category.isActive,
    });
  }

  async function handleSave() {
    if (!form) return;
    setFormError(null);

    if (isUploading) {
      setFormError("Wait for the image upload to finish before saving.");
      return;
    }

    const name = form.name.trim();
    if (!name) {
      setFormError("Category name is required.");
      return;
    }

    const parsedOrder = Number(form.order);
    const payload: CategoryInput = {
      name,
      imageUrl: form.imageUrl.trim(),
      imageAlt: form.imageAlt.trim() || undefined,
      order: Number.isFinite(parsedOrder) ? Math.trunc(parsedOrder) : nextOrder,
      isActive: form.isActive,
    };

    try {
      if (form.id) {
        await updateCategory.mutateAsync({ id: form.id, payload });
        addAdminToast(`${name} updated`);
      } else {
        await createCategory.mutateAsync(payload);
        addAdminToast(`${name} added`);
      }
      setForm(null);
    } catch (mutationError) {
      setFormError(formatApiError(mutationError));
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    setActionError(null);

    try {
      await deleteCategory.mutateAsync(pendingDelete.id);
      addAdminToast(`${pendingDelete.name} deleted`);
      setPendingDelete(null);
    } catch (mutationError) {
      setPendingDelete(null);
      setActionError(formatApiError(mutationError));
    }
  }

  return (
    <AdminPage>
      <PageHeader
        title="Categories"
        description="The categories the storefront shows in the homepage Categories section, shop circles, mobile menu, search and product pages. Add, rename, reorder, hide or delete them here. A category that still has products cannot be deleted until those products are moved or removed."
        action={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden />
            Add category
          </Button>
        }
      />

      {actionError ? (
        <AdminAlert title="Could not complete that change">{actionError}</AdminAlert>
      ) : null}

      {form ? (
        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {form.id ? "Edit category" : "Add category"}
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  {form.id
                    ? "Rename, reorder or change the artwork. The slug stays fixed so existing products keep matching."
                    : "The URL slug is generated from the name. A new category appears on the storefront once it is live."}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setForm(null)} aria-label="Close form">
                <X className="h-4 w-4" aria-hidden />
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Name">
                <Input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. Smart Gadgets"
                  maxLength={60}
                  required
                />
              </AdminField>

              <AdminField label="Sort order">
                <Input
                  type="number"
                  inputMode="numeric"
                  value={form.order}
                  onChange={(event) => setForm({ ...form, order: event.target.value })}
                />
              </AdminField>

              <div className="sm:col-span-2">
                <ImageUploadField
                  value={form.imageUrl}
                  onChange={(url) => setForm({ ...form, imageUrl: url })}
                  assetType="category-image"
                  uploadLabel="Upload image"
                  replaceLabel="Replace image"
                  previewClassName="aspect-square w-32"
                  previewImageClassName="object-contain"
                  onUploadingChange={setIsUploading}
                  helpText="Square PNG, JPG, WebP or AVIF, up to 5MB. Shown on the homepage Categories tiles, shop circles and menu tiles."
                />
              </div>

              <AdminField label="Image alt text (optional)">
                <Input
                  value={form.imageAlt}
                  onChange={(event) => setForm({ ...form, imageAlt: event.target.value })}
                  placeholder={form.name || "Describe the category image"}
                  maxLength={160}
                />
              </AdminField>

              <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
                  className="h-4 w-4 accent-primary"
                />
                Show on the storefront
              </label>
            </div>

            {formError ? <AdminAlert title="Could not save the category">{formError}</AdminAlert> : null}

            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void handleSave()} disabled={saving || isUploading}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Save className="h-4 w-4" aria-hidden />
                )}
                {form.id ? "Save changes" : "Add category"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setForm(null)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center gap-2 text-sm text-ink-soft">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading categories...
          </CardContent>
        </Card>
      ) : isError ? (
        <AdminAlert title="Unable to load categories">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error?.message || "The categories API returned an error."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        </AdminAlert>
      ) : categories.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="admin-glass admin-glass-tinted flex h-11 w-11 items-center justify-center rounded-[16px] text-accent-dark">
              <HelixMark className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-ink">No categories yet</p>
            <p className="max-w-md text-sm text-ink-soft">
              Add the first category to populate the homepage Categories section and shop filters.
            </p>
            <Button type="button" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden />
              Add category
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => {
            const count = category.productCount ?? 0;
            const deleteBlocked = count > 0;

            return (
              <Card key={category.id}>
                <CardContent className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-border bg-surface-warm">
                      {category.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={category.imageUrl}
                          alt={category.imageAlt ?? category.name}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <LayoutGrid className="h-5 w-5 text-ink-faint" aria-hidden />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-semibold text-ink">{category.name}</h2>
                        {category.isActive ? (
                          <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-success">
                            Live
                          </span>
                        ) : (
                          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                            Hidden
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink-muted">/{category.slug}</p>
                      <p className="mt-2 text-xs text-ink-soft">
                        {count} product{count === 1 ? "" : "s"} · order {category.order}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => openEdit(category)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={deleteBlocked}
                      title={
                        deleteBlocked
                          ? "Move or delete this category's products before deleting it."
                          : `Delete ${category.name}`
                      }
                      onClick={() => setPendingDelete(category)}
                      className="text-danger hover:bg-accent-pale disabled:text-ink-faint"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${pendingDelete.name}?` : "Delete category?"}
        description={
          pendingDelete
            ? `“${pendingDelete.name}” will be removed from the storefront's Categories section, shop filters and menus. Its banner and image rows are removed too. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete category"
        loadingLabel="Deleting..."
        confirmVariant="destructive"
        isLoading={deleteCategory.isPending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </AdminPage>
  );
}
