"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { formatApiError } from "@/lib/api-errors";
import { PencilLine, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import {
  AdminAlert,
  AdminField,
  AdminFilterBar,
  AdminMobileList,
  AdminMobileRow,
  AdminPage,
  AdminPagination,
  AdminSelect,
  AdminTableShell,
} from "@/components/admin-ui";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useProducts } from "@/hooks/use-products";
import { INVENTORY_QUERY_KEY, useInventorySettings } from "@/hooks/use-inventory";
import { ADMIN_DASHBOARD_SUMMARY_QUERY_KEY } from "@/hooks/use-dashboard";
import { productService } from "@/services/product.service";
import type { Product } from "@/lib/types/product";
import { getInventoryStockStatus } from "@/lib/inventory";

const PAGE_SIZE = 10;

function formatPrice(price: number) {
  return `BDT ${price.toLocaleString("en-US")}`;
}

function formatDate(value?: string) {
  if (!value) {
    return "-";
  }

  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getProductTitle(product: Product) {
  // `||`, not `??`: an empty short name is a valid stored value meaning "use the
  // title", and `??` would print the empty string instead of falling through.
  return product.shortName || product.title || product.name || "Untitled product";
}

function getProductPrice(product: Product) {
  return product.salePrice ?? product.price;
}

/** Shows the struck-through main price next to the price the customer pays. */
function ProductPrice({ product }: { product: Product }) {
  const current = getProductPrice(product);
  const compareAt = product.compareAtPrice;
  const hasDiscount = typeof compareAt === "number" && compareAt > current;
  return (
    <div className="flex flex-wrap items-baseline gap-x-1.5">
      {hasDiscount && (
        <span className="text-xs font-normal text-[#97979d] line-through">
          {formatPrice(compareAt)}
        </span>
      )}
      <span className="font-semibold text-[#0b0b0c]">{formatPrice(current)}</span>
    </div>
  );
}

function getStockStatus(product: Product, defaultLowStockThreshold: number) {
  return getInventoryStockStatus(product.stock ?? 0, product.lowStockThreshold ?? defaultLowStockThreshold);
}

function ProductThumb({ product, title }: { product: Product; title: string }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e8e8e5] bg-[#f4f4f2]">
      {product.images?.[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={product.images[0]} alt={title} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="px-1 text-center text-[10px] text-[#55555b]">No image</span>
      )}
    </div>
  );
}

function ProductTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 5 }).map((_, index) => (
        <TableRow key={index}>
          <TableCell>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 animate-pulse rounded-xl bg-[#ebebe8]" />
              <div className="space-y-2">
                <div className="h-4 w-40 animate-pulse rounded bg-[#ebebe8]" />
                <div className="h-3 w-24 animate-pulse rounded bg-[#ebebe8]" />
              </div>
            </div>
          </TableCell>
          <TableCell><div className="h-4 w-24 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-24 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-16 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-6 w-24 animate-pulse rounded-full bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-24 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-8 w-28 animate-pulse rounded-md bg-[#ebebe8]" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const inventorySettingsQuery = useInventorySettings();
  const [searchInput, setSearchInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in-stock">("all");
  const [page, setPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (productId: string) => productService.deleteProduct(productId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY }),
      ]);
    },
  });

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      category: categoryInput.trim() || undefined,
      inStock: stockFilter === "in-stock",
      page,
      limit: PAGE_SIZE,
    }),
    [categoryInput, debouncedSearch, page, stockFilter],
  );

  const { data, isLoading, isFetching, isError, error, refetch } = useProducts(filters);

  const products = data?.products ?? [];
  const defaultLowStockThreshold = inventorySettingsQuery.data?.defaultLowStockThreshold ?? 5;
  const totalPages = Math.max(data?.totalPages ?? 0, 1);
  const hasProducts = products.length > 0;
  const isFiltered = Boolean(debouncedSearch || categoryInput.trim() || stockFilter !== "all");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  function openDeleteDialog(product: Product) {
    setDeleteError(null);
    setPendingDelete(product);
  }

  async function confirmDelete() {
    if (!pendingDelete) {
      return;
    }

    setDeleteError(null);

    try {
      await deleteMutation.mutateAsync(pendingDelete.id);
      setPendingDelete(null);
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to delete the product.");
      setDeleteError(message);
    }
  }

  return (
    <AdminPage>
      <PageHeader
        title="Products"
        description="Manage your product catalog and inventory."
        action={
          <Button asChild>
            <Link href="/products/new">
              <Plus className="h-4 w-4" />
              Add Product
            </Link>
          </Button>
        }
      />

      <AdminFilterBar>
        <AdminField label="Search" className="xl:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#55555b]" />
            <Input
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              placeholder="Search products..."
              className="pl-9"
            />
          </div>
        </AdminField>
        <AdminField label="Category">
          <Input
            value={categoryInput}
            onChange={(event) => {
              setPage(1);
              setCategoryInput(event.target.value);
            }}
            placeholder="Enter an exact category"
          />
        </AdminField>
        <AdminField label="Stock">
          <AdminSelect
            value={stockFilter}
            onChange={(event) => {
              setPage(1);
              setStockFilter(event.target.value as "all" | "in-stock");
            }}
          >
            <option value="all">All stock</option>
            <option value="in-stock">In stock only</option>
          </AdminSelect>
        </AdminField>
      </AdminFilterBar>

      <Card>
        <CardHeader>
          <CardTitle>Product Catalog</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isError ? (
            <AdminAlert title="Unable to load products" tone="danger">
              {error.message || "The products API returned an error."}
              <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </AdminAlert>
          ) : isLoading ? (
            <AdminTableShell className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <ProductTableSkeleton />
              </Table>
            </AdminTableShell>
          ) : hasProducts ? (
            <>
              {isFetching ? <div className="text-xs text-[#55555b]">Updating results...</div> : null}
              <AdminTableShell className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Stock</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Updated</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {products.map((product) => {
                      const title = getProductTitle(product);
                      const stockStatus = getStockStatus(product, defaultLowStockThreshold);

                      return (
                        <TableRow key={product.id}>
                          <TableCell>
                            <div className="flex min-w-[220px] items-center gap-3">
                              <ProductThumb product={product} title={title} />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-[#0b0b0c]">{title}</div>
                                <div className="mt-1 truncate text-xs text-[#55555b]">{product.brand}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-[#55555b]">{product.category}</TableCell>
                          <TableCell className="font-semibold text-[#0b0b0c]"><ProductPrice product={product} /></TableCell>
                          <TableCell className="font-semibold text-[#0b0b0c]">{product.stock}</TableCell>
                          <TableCell><StatusBadge label={stockStatus} /></TableCell>
                          <TableCell className="text-[#55555b]">{formatDate(product.updatedAt ?? product.createdAt)}</TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="outline" size="sm" asChild>
                                <Link href={`/products/${product.id}`}>
                                  <PencilLine className="h-4 w-4" />
                                  Edit
                                </Link>
                              </Button>
                              <Button variant="outline" size="sm" type="button" onClick={() => openDeleteDialog(product)}>
                                <Trash2 className="h-4 w-4" />
                                Delete
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </AdminTableShell>

              <AdminMobileList>
                {products.map((product) => {
                  const title = getProductTitle(product);
                  const stockStatus = getStockStatus(product, defaultLowStockThreshold);

                  return (
                    <AdminMobileRow key={product.id} className="space-y-4">
                      <div className="flex items-start gap-3">
                        <ProductThumb product={product} title={title} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-[#0b0b0c]">{title}</div>
                          <div className="mt-1 truncate text-xs text-[#55555b]">
                            {product.brand} / {product.category}
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <StatusBadge label={stockStatus} />
                            <span className="text-xs font-semibold text-[#0b0b0c]">{product.stock} stock</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm font-semibold text-[#0b0b0c]"><ProductPrice product={product} /></div>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/products/${product.id}`}>
                              <PencilLine className="h-4 w-4" />
                              Edit
                            </Link>
                          </Button>
                          <Button variant="outline" size="sm" type="button" onClick={() => openDeleteDialog(product)} aria-label={`Delete ${title}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </AdminMobileRow>
                  );
                })}
              </AdminMobileList>

              <AdminPagination
                page={page}
                totalPages={totalPages}
                onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
                onNext={() => setPage((current) => Math.min(current + 1, totalPages))}
              />
            </>
          ) : (
            <EmptyState
              title="No products found"
              description={
                isFiltered
                  ? "Try changing your search or filters."
                  : "The products API returned an empty list."
              }
            />
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${getProductTitle(pendingDelete)}?` : "Delete product?"}
        description={
          pendingDelete
            ? `This will permanently delete ${getProductTitle(pendingDelete)} from the catalog.`
            : "This will permanently delete the selected product from the catalog."
        }
        confirmLabel="Delete Product"
        confirmVariant="destructive"
        loadingLabel="Deleting..."
        isLoading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleteMutation.isPending) {
            setPendingDelete(null);
            setDeleteError(null);
          }
        }}
      />

      {deleteError ? <AdminAlert tone="danger">{deleteError}</AdminAlert> : null}
    </AdminPage>
  );
}
