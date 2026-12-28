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
import { Badge } from "@/components/ui/badge";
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
import { useCombos } from "@/hooks/use-combos";
import { INVENTORY_QUERY_KEY, useInventorySettings } from "@/hooks/use-inventory";
import { ADMIN_DASHBOARD_SUMMARY_QUERY_KEY } from "@/hooks/use-dashboard";
import { comboService } from "@/services/combo.service";
import type { Combo } from "@/lib/types/combo";
import { getInventoryStockStatus } from "@/lib/inventory";

const PAGE_SIZE = 10;

type ComboSort = "newest" | "price-asc" | "price-desc" | "popularity";

function formatPrice(price: number) {
  return `BDT ${price.toLocaleString("en-US")}`;
}

function getComboTitle(combo: Combo) {
  return combo.title ?? combo.name ?? "Untitled combo";
}

function getCompareAtPrice(combo: Combo) {
  return combo.compareAtPrice ?? 0;
}

function getSavings(combo: Combo) {
  if (typeof combo.savings === "number" && combo.savings > 0) {
    return combo.savings;
  }

  const compareAtPrice = getCompareAtPrice(combo);
  return compareAtPrice > combo.price ? compareAtPrice - combo.price : 0;
}

function getStockStatus(stock: number, defaultLowStockThreshold: number) {
  return getInventoryStockStatus(stock, defaultLowStockThreshold);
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

function ComboThumb({ combo, title }: { combo: Combo; title: string }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e8e8e5] bg-[#f4f4f2]">
      {combo.images?.[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={combo.images[0]} alt={title} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="px-1 text-center text-[10px] text-[#55555b]">No image</span>
      )}
    </div>
  );
}

function ComboTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 5 }).map((_, index) => (
        <TableRow key={index}>
          <TableCell>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 animate-pulse rounded-xl bg-[#ebebe8]" />
              <div className="space-y-2">
                <div className="h-4 w-56 animate-pulse rounded bg-[#ebebe8]" />
                <div className="h-3 w-40 animate-pulse rounded bg-[#ebebe8]" />
              </div>
            </div>
          </TableCell>
          <TableCell><div className="h-4 w-24 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-16 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-6 w-24 animate-pulse rounded-full bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-16 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-24 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-8 w-28 animate-pulse rounded-md bg-[#ebebe8]" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}

export default function CombosPage() {
  const queryClient = useQueryClient();
  const inventorySettingsQuery = useInventorySettings();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState<ComboSort>("newest");
  const [pendingDelete, setPendingDelete] = useState<Combo | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const filters = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch || undefined,
      sort,
    }),
    [debouncedSearch, page, sort],
  );

  const { data, isLoading, isFetching, isError, error, refetch } = useCombos(filters);

  const combos = data?.combos ?? [];
  const defaultLowStockThreshold = inventorySettingsQuery.data?.defaultLowStockThreshold ?? 5;
  const totalPages = Math.max(data?.totalPages ?? 0, 1);
  const hasCombos = combos.length > 0;

  const deleteMutation = useMutation({
    mutationFn: (comboId: string) => comboService.deleteCombo(comboId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-combos"] }),
        queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY }),
      ]);
    },
  });

  async function confirmDelete() {
    if (!pendingDelete) {
      return;
    }

    setDeleteError(null);

    try {
      await deleteMutation.mutateAsync(pendingDelete.id);
      setPendingDelete(null);
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to delete the combo.");
      setDeleteError(message);
    }
  }

  return (
    <AdminPage>
      <PageHeader
        title="Combos"
        description="Manage bundles and curated sets."
        action={
          <Button asChild>
            <Link href="/combos/new">
              <Plus className="h-4 w-4" />
              Add Combo
            </Link>
          </Button>
        }
      />

      <AdminFilterBar className="xl:[&>div]:grid-cols-3">
        <AdminField label="Search" className="xl:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#55555b]" />
            <Input
              value={searchInput}
              onChange={(event) => {
                setPage(1);
                setSearchInput(event.target.value);
              }}
              placeholder="Search combos..."
              className="pl-9"
            />
          </div>
        </AdminField>
        <AdminField label="Sort">
          <AdminSelect
            value={sort}
            onChange={(event) => {
              setPage(1);
              setSort(event.target.value as ComboSort);
            }}
          >
            <option value="newest">Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="popularity">Popularity</option>
          </AdminSelect>
        </AdminField>
      </AdminFilterBar>

      <Card>
        <CardHeader>
          <CardTitle>Combo Catalog</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isError ? (
            <AdminAlert title="Unable to load combos" tone="danger">
              {error.message || "The combos API returned an error."}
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
                    <TableHead>Combo</TableHead>
                    <TableHead>Pricing</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Included</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <ComboTableSkeleton />
              </Table>
            </AdminTableShell>
          ) : hasCombos ? (
            <>
              {isFetching ? <div className="text-xs text-[#55555b]">Updating results...</div> : null}
              <AdminTableShell className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Combo</TableHead>
                      <TableHead>Pricing</TableHead>
                      <TableHead>Stock</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Included</TableHead>
                      <TableHead>Updated</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {combos.map((combo) => {
                      const title = getComboTitle(combo);
                      const stockStatus = getStockStatus(combo.stock, defaultLowStockThreshold);
                      const compareAtPrice = getCompareAtPrice(combo);
                      const savings = getSavings(combo);
                      const includedCount = combo.includedItems?.length ?? 0;

                      return (
                        <TableRow key={combo.id}>
                          <TableCell>
                            <div className="flex min-w-[240px] items-center gap-3">
                              <ComboThumb combo={combo} title={title} />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-[#0b0b0c]">{title}</div>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#55555b]">
                                  {combo.badge ? <Badge variant="outline">{combo.badge}</Badge> : null}
                                  {combo.routineTag ? <span>{combo.routineTag}</span> : null}
                                  {combo.brand ? <span>{combo.brand}</span> : null}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-semibold text-[#0b0b0c]">{formatPrice(combo.price)}</div>
                            <div className="mt-1 text-xs text-[#55555b]">
                              {compareAtPrice > 0 ? <span className="line-through">{formatPrice(compareAtPrice)}</span> : "No compare-at price"}
                            </div>
                            {savings > 0 ? <div className="mt-1 text-xs font-semibold text-[#178046]">Save {formatPrice(savings)}</div> : null}
                          </TableCell>
                          <TableCell className="font-semibold text-[#0b0b0c]">{combo.stock}</TableCell>
                          <TableCell><StatusBadge label={stockStatus} /></TableCell>
                          <TableCell>{includedCount}</TableCell>
                          <TableCell className="text-[#55555b]">{formatDate(combo.updatedAt ?? combo.createdAt)}</TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="outline" size="sm" asChild>
                                <Link href={`/combos/${combo.id}`}>
                                  <PencilLine className="h-4 w-4" />
                                  Edit
                                </Link>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setPendingDelete(combo);
                                }}
                              >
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
                {combos.map((combo) => {
                  const title = getComboTitle(combo);
                  const stockStatus = getStockStatus(combo.stock, defaultLowStockThreshold);

                  return (
                    <AdminMobileRow key={combo.id} className="space-y-4">
                      <div className="flex items-start gap-3">
                        <ComboThumb combo={combo} title={title} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-[#0b0b0c]">{title}</div>
                          <div className="mt-1 truncate text-xs text-[#55555b]">
                            {combo.routineTag || combo.brand || "Curated set"}
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <StatusBadge label={stockStatus} />
                            <span className="text-xs font-semibold text-[#0b0b0c]">{combo.stock} stock</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm font-semibold text-[#0b0b0c]">{formatPrice(combo.price)}</div>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/combos/${combo.id}`}>
                              <PencilLine className="h-4 w-4" />
                              Edit
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setPendingDelete(combo);
                            }}
                            aria-label={`Delete ${title}`}
                          >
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
              title={debouncedSearch ? "No combos matched your search" : "No combos found"}
              description={
                debouncedSearch
                  ? "Try a different search term or clear the search box."
                  : "The combo API returned an empty list."
              }
            />
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${getComboTitle(pendingDelete)}?` : "Delete combo?"}
        description={
          pendingDelete
            ? `This will permanently delete ${getComboTitle(pendingDelete)} from the catalog.`
            : "This will permanently delete the selected combo from the catalog."
        }
        confirmLabel="Delete Combo"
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
