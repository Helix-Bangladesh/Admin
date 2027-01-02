"use client";

import { useEffect, useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Power, RefreshCw, X } from "lucide-react";
import {
  AdminAlert,
  AdminField,
  AdminMobileList,
  AdminMobileRow,
  AdminPage,
  AdminPagination,
  AdminSelect,
  AdminTableShell,
} from "@/components/admin-ui";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addAdminToast } from "@/lib/admin-toast";
import { formatApiError } from "@/lib/api-errors";
import type { CubexoProduct, CubexoProductInput } from "@/lib/types/cubexo-warranty";
import { cubexoWarrantyService } from "@/services/cubexo-warranty.service";
import { CubexoStatusBadge } from "./cubexo-status-badge";
import { formatCubexoDateTime } from "./utils";

type ProductFormState = {
  productName: string;
  productModel: string;
  productCategory: string;
  warrantyDurationMonths: string;
  serialNumberPrefix: string;
  isActive: boolean;
};

const formStateFrom = (product: CubexoProduct | null): ProductFormState => ({
  productName: product?.productName ?? "",
  productModel: product?.productModel ?? "",
  productCategory: product?.productCategory ?? "",
  warrantyDurationMonths: String(product?.warrantyDurationMonths ?? 12),
  serialNumberPrefix: product?.serialNumberPrefix ?? "",
  isActive: product?.isActive ?? true,
});

function ProductFormDialog({
  product,
  onClose,
}: {
  product: CubexoProduct | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProductFormState>(() => formStateFrom(product));
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const mutation = useMutation({
    mutationFn: (payload: CubexoProductInput) =>
      product ? cubexoWarrantyService.updateProduct(product.id, payload) : cubexoWarrantyService.createProduct(payload),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["cubexo-warranty"] });
      addAdminToast(product ? `Product "${saved.productName}" updated` : `Product "${saved.productName}" created`);
      onClose();
    },
    onError: (error) => setFormError(formatApiError(error, "Could not save the product")),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const months = Number(form.warrantyDurationMonths);
    if (!Number.isInteger(months) || months < 1 || months > 120) {
      setFormError("Warranty duration must be a whole number between 1 and 120 months.");
      return;
    }
    if (!form.productName.trim() || !form.productCategory.trim()) {
      setFormError("Product name and category are required.");
      return;
    }
    mutation.mutate({
      productName: form.productName.trim(),
      productModel: form.productModel.trim(),
      productCategory: form.productCategory.trim(),
      warrantyDurationMonths: months,
      serialNumberPrefix: form.serialNumberPrefix.trim().toUpperCase(),
      isActive: form.isActive,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center overflow-y-auto bg-black/45 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !mutation.isPending) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={product ? "Edit warranty product" : "Add warranty product"}
        className="admin-glass-strong admin-page-enter relative my-auto w-full max-w-xl overflow-hidden rounded-[28px] text-ink shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
              CUBEXO warranty product
            </p>
            <h2 className="mt-1 text-lg font-semibold text-ink">
              {product ? "Edit product" : "Add product"}
            </h2>
            <p className="mt-1 text-xs leading-5 text-ink-soft">
              Customers can register only active products. Warranty dates are calculated from the
              purchase date using this duration.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            aria-label="Close product form"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-accent-pale hover:text-accent-dark disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 px-5 py-5 sm:px-6">
          {formError ? <AdminAlert title="Product not saved">{formError}</AdminAlert> : null}

          <AdminField label="Product name *">
            <Input
              required
              maxLength={160}
              value={form.productName}
              placeholder="e.g. Wireless Earbuds"
              onChange={(event) => setForm({ ...form, productName: event.target.value })}
            />
          </AdminField>

          <div className="grid gap-4 sm:grid-cols-2">
            <AdminField label="Product model (optional)">
              <Input
                maxLength={120}
                value={form.productModel}
                placeholder="Model number or variant"
                onChange={(event) => setForm({ ...form, productModel: event.target.value })}
              />
            </AdminField>
            <AdminField label="Product category *">
              <Input
                required
                maxLength={100}
                value={form.productCategory}
                placeholder="e.g. Audio"
                onChange={(event) => setForm({ ...form, productCategory: event.target.value })}
              />
            </AdminField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <AdminField label="Warranty duration (months) *">
              <Input
                required
                type="number"
                min={1}
                max={120}
                step={1}
                value={form.warrantyDurationMonths}
                onChange={(event) => setForm({ ...form, warrantyDurationMonths: event.target.value })}
              />
            </AdminField>
            <AdminField label="Serial number prefix (optional)">
              <Input
                maxLength={40}
                value={form.serialNumberPrefix}
                placeholder="e.g. CBX-AU"
                onChange={(event) =>
                  setForm({ ...form, serialNumberPrefix: event.target.value.toUpperCase() })
                }
              />
            </AdminField>
          </div>
          <p className="-mt-1 text-xs leading-5 text-ink-muted">
            When a prefix is set, newly added and imported serial numbers for this product must start
            with it. Leave blank to accept any valid serial format.
          </p>

          <label className="flex items-center gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-line accent-current"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
            />
            Active — available for customer warranty registration
          </label>

          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {product ? "Save changes" : "Create product"}
            </Button>
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CubexoProductManager() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [formTarget, setFormTarget] = useState<CubexoProduct | "new" | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["cubexo-warranty", "products", "list", { debouncedSearch, status, page }],
    queryFn: () =>
      cubexoWarrantyService.listProducts({
        search: debouncedSearch || undefined,
        status,
        page,
        limit: 20,
      }),
    placeholderData: keepPreviousData,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      cubexoWarrantyService.updateProduct(id, { isActive }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["cubexo-warranty"] });
      addAdminToast(updated.isActive ? `"${updated.productName}" activated` : `"${updated.productName}" deactivated`);
    },
    onError: (toggleError) => addAdminToast(formatApiError(toggleError, "Could not change product status"), "error"),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(data?.totalPages ?? 1, 1);
  const hasFilters = debouncedSearch !== "" || status !== "all";

  const handleToggle = (product: CubexoProduct) => {
    if (
      product.isActive &&
      !window.confirm(
        `Deactivate "${product.productName}"? Existing registrations and authorized serials are kept, but customers will no longer be able to register it.`,
      )
    ) {
      return;
    }
    toggleMutation.mutate({ id: product.id, isActive: !product.isActive });
  };

  return (
    <AdminPage>
      <PageHeader
        title="Warranty Products"
        description="Products eligible for CUBEXO HITECH warranty registration. Set each product's warranty duration in months. Products are deactivated rather than deleted so historic registrations stay intact."
        action={
          <Button type="button" onClick={() => setFormTarget("new")}>
            <Plus className="h-4 w-4" /> Add product
          </Button>
        }
      />

      <div className="admin-glass rounded-[26px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <AdminField label="Search" className="xl:col-span-2">
            <Input
              type="search"
              value={searchInput}
              placeholder="Product name, model, category or serial prefix"
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </AdminField>
          <AdminField label="Status">
            <AdminSelect
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as "all" | "active" | "inactive");
                setPage(1);
              }}
            >
              <option value="all">All products</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </AdminSelect>
          </AdminField>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>{isFetching && !isLoading ? "Refreshing results…" : `${total} product${total === 1 ? "" : "s"} found`}</span>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setDebouncedSearch("");
                setStatus("all");
                setPage(1);
              }}
              className="font-semibold text-accent-dark underline decoration-line underline-offset-4 hover:text-ink"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {isError ? (
        <AdminAlert title="Unable to load warranty products">
          {formatApiError(error, "The server did not answer.")}
          <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        </AdminAlert>
      ) : isLoading ? (
        <div className="admin-glass flex items-center gap-3 rounded-[26px] px-5 py-10 text-sm text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading products...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No products match these filters" : "No warranty products yet"}
          description={
            hasFilters
              ? "Try a different search or clear the status filter."
              : "Add the first CUBEXO HITECH product and configure how many months of warranty registration it carries."
          }
        />
      ) : (
        <AdminTableShell>
          <table className="hidden w-full min-w-[900px] text-left text-sm md:table">
            <thead>
              <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Warranty</th>
                <th className="px-4 py-3 font-semibold">Serial prefix</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((product) => {
                const toggling = toggleMutation.isPending && toggleMutation.variables?.id === product.id;
                return (
                  <tr key={product.id} className="align-top transition-colors hover:bg-surface-hover">
                    <td className="px-4 py-4">
                      <p className="font-medium text-ink">{product.productName}</p>
                      {product.productModel ? (
                        <p className="mt-1 text-xs text-ink-soft">{product.productModel}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-4 text-ink-soft">{product.productCategory}</td>
                    <td className="px-4 py-4 font-medium text-ink">{product.warrantyDurationMonths} months</td>
                    <td className="px-4 py-4">
                      {product.serialNumberPrefix ? (
                        <span className="font-mono text-xs text-ink">{product.serialNumberPrefix}</span>
                      ) : (
                        <span className="text-xs text-ink-muted">Any format</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <CubexoStatusBadge label={product.isActive ? "Active" : "Inactive"} />
                    </td>
                    <td className="px-4 py-4 text-xs text-ink-soft">{formatCubexoDateTime(product.updatedAt)}</td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setFormTarget(product)}>
                          <Pencil className="h-4 w-4" /> Edit
                        </Button>
                        <Button
                          type="button"
                          variant={product.isActive ? "outline" : "secondary"}
                          size="sm"
                          disabled={toggling}
                          onClick={() => handleToggle(product)}
                        >
                          {toggling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
                          {product.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <AdminMobileList>
            {items.map((product) => {
              const toggling = toggleMutation.isPending && toggleMutation.variables?.id === product.id;
              return (
                <AdminMobileRow key={product.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{product.productName}</p>
                      {product.productModel ? <p className="mt-1 text-xs text-ink-soft">{product.productModel}</p> : null}
                    </div>
                    <CubexoStatusBadge label={product.isActive ? "Active" : "Inactive"} />
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-ink-soft">
                    <p>Category: {product.productCategory}</p>
                    <p>Warranty: {product.warrantyDurationMonths} months</p>
                    <p>
                      Serial prefix:{" "}
                      {product.serialNumberPrefix ? (
                        <span className="font-mono">{product.serialNumberPrefix}</span>
                      ) : (
                        "Any format"
                      )}
                    </p>
                    <p>Updated {formatCubexoDateTime(product.updatedAt)}</p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => setFormTarget(product)}>
                      <Pencil className="h-4 w-4" /> Edit
                    </Button>
                    <Button
                      type="button"
                      variant={product.isActive ? "outline" : "secondary"}
                      size="sm"
                      className="flex-1"
                      disabled={toggling}
                      onClick={() => handleToggle(product)}
                    >
                      {toggling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
                      {product.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </AdminMobileRow>
              );
            })}
          </AdminMobileList>

          {totalPages > 1 ? (
            <div className="px-4 pb-4 sm:px-5">
              <AdminPagination
                page={page}
                totalPages={totalPages}
                onPrevious={() => setPage((current) => Math.max(1, current - 1))}
                onNext={() => setPage((current) => Math.min(totalPages, current + 1))}
              />
            </div>
          ) : null}
        </AdminTableShell>
      )}

      {formTarget ? (
        <ProductFormDialog
          key={formTarget === "new" ? "new" : formTarget.id}
          product={formTarget === "new" ? null : formTarget}
          onClose={() => setFormTarget(null)}
        />
      ) : null}
    </AdminPage>
  );
}
