"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatApiError } from "@/lib/api-errors";
import { AlertTriangle, BookOpen, Boxes, Package, RefreshCw, Search, Warehouse } from "lucide-react";
import {
  AdminAlert,
  AdminField,
  AdminFilterBar,
  AdminMobileList,
  AdminMobileRow,
  AdminPage,
  AdminSelect,
  AdminTableShell,
} from "@/components/admin-ui";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { StockDialog } from "@/components/stock-dialog";
import { InventoryActionDialog } from "@/components/inventory-action-dialog";
import { InventoryHistoryDialog } from "@/components/inventory-history-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { INVENTORY_QUERY_KEY, useInventoryCatalog } from "@/hooks/use-inventory";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getInventoryStockStatus } from "@/lib/inventory";
import { comboService } from "@/services/combo.service";
import { productService } from "@/services/product.service";
import type { Combo } from "@/lib/types/combo";
import type { Product } from "@/lib/types/product";
import { ADMIN_DASHBOARD_SUMMARY_QUERY_KEY } from "@/hooks/use-dashboard";
import { cn } from "@/lib/utils";

type InventoryTypeFilter = "all" | "product" | "combo";
type InventoryStatusFilter = "all" | "in-stock" | "low-stock" | "out-of-stock" | "restock-needed";
type AvailabilityFilter = "all" | "in_stock" | "pre_order";

type InventoryItem = {
  id: string;
  type: "product" | "combo";
  name: string;
  image?: string;
  context: string;
  stock: number;
  effectiveLowStockThreshold: number;
  price: number;
  lastUpdated?: string;
  searchText: string;
  availabilityMode: "in_stock" | "pre_order";
  preOrder?: Product["preOrder"];
};

function formatCurrency(amount: number) {
  return `BDT ${amount.toLocaleString("en-US")}`;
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

function getStatusFilterValue(stock: number, effectiveLowStockThreshold: number): InventoryStatusFilter {
  const status = getInventoryStockStatus(stock, effectiveLowStockThreshold);
  if (status === "Out of Stock") return "out-of-stock";
  if (status === "Low Stock") return "low-stock";
  return "in-stock";
}

function needsRestock(item: Pick<InventoryItem, "stock" | "effectiveLowStockThreshold">) {
  return item.stock <= item.effectiveLowStockThreshold;
}

function isPreOrderItem(item: InventoryItem) {
  return item.type === "product" && (item.availabilityMode === "pre_order" || item.preOrder?.status === "arrived");
}

function StockStatusCell({ item }: { item: InventoryItem }) {
  const stockStatus = getInventoryStockStatus(item.stock, item.effectiveLowStockThreshold);
  const showRestockNeeded = !isPreOrderItem(item) && needsRestock(item);

  return (
    <div className="flex flex-col items-start gap-1.5">
      <StatusBadge label={stockStatus} />
      {showRestockNeeded ? (
        <span className="text-[10px] align-middle font-semibold uppercase tracking-[0.12em] text-[#b76e00] sm:text-[11px]">
          Restock needed
        </span>
      ) : null}
    </div>
  );
}

function titleCase(value: string) {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function normalizeProducts(products: Product[], defaultLowStockThreshold: number): InventoryItem[] {
  return products.map((product) => ({
    id: product.id,
    type: "product",
    name: product.title ?? product.name ?? "Untitled product",
    image: product.images?.[0],
    context: product.brand || "-",
    stock: product.stock ?? 0,
    effectiveLowStockThreshold: product.lowStockThreshold ?? defaultLowStockThreshold,
    price: product.salePrice ?? product.price ?? 0,
    lastUpdated: product.updatedAt ?? product.createdAt,
    availabilityMode: product.availabilityMode === "pre_order" ? "pre_order" : "in_stock",
    preOrder: product.preOrder,
    searchText: [product.title, product.name, product.brand, product.category, product.description]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  }));
}

function normalizeCombos(combos: Combo[], defaultLowStockThreshold: number): InventoryItem[] {
  return combos.map((combo) => ({
    id: combo.id,
    type: "combo",
    name: combo.title ?? combo.name ?? "Untitled combo",
    image: combo.images?.[0],
    context: combo.routineTag || combo.brand || "-",
    stock: combo.stock ?? 0,
    effectiveLowStockThreshold: defaultLowStockThreshold,
    price: combo.price ?? 0,
    lastUpdated: combo.updatedAt ?? combo.createdAt,
    availabilityMode: "in_stock",
    searchText: [combo.title, combo.name, combo.brand, combo.routineTag, combo.description]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  }));
}

function InventoryThumb({ item }: { item: InventoryItem }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e8e8e5] bg-[#f4f4f2]">
      {item.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="px-1 text-center text-[10px] text-[#55555b]">No image</span>
      )}
    </div>
  );
}

function InventoryTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 6 }).map((_, index) => (
        <TableRow key={index}>
          <TableCell>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 animate-pulse rounded-xl bg-[#ebebe8]" />
              <div className="space-y-2">
                <div className="h-4 w-48 animate-pulse rounded bg-[#ebebe8]" />
                <div className="h-3 w-24 animate-pulse rounded bg-[#ebebe8]" />
              </div>
            </div>
          </TableCell>
          <TableCell><div className="h-6 w-20 animate-pulse rounded-full bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-28 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-16 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-4 w-16 animate-pulse rounded bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-6 w-24 animate-pulse rounded-full bg-[#ebebe8]" /></TableCell>
          <TableCell><div className="h-9 w-24 animate-pulse rounded-md bg-[#ebebe8]" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}

function KpiCard({
  label,
  value,
  tone,
  icon: Icon,
}: {
  label: string;
  value: number;
  tone: "pink" | "success" | "warning" | "danger";
  icon: typeof Warehouse;
}) {
  const styles = {
    pink: "bg-[#fef3f3] text-[#e5161d]",
    success: "bg-[#e6f4ec] text-[#178046]",
    warning: "bg-[#fff3df] text-[#b76e00]",
    danger: "bg-[#fef3f3] text-[#b90f15]",
  }[tone];

  return (
    <Card className={tone === "danger" || tone === "warning" ? "border-[#e8e8e5]" : undefined}>
      <CardContent className="p-5 sm:p-6">
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl", styles)}>
          <Icon className="h-5 w-5" />
        </div>
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#55555b]">{label}</p>
        <div className="mt-2 text-[22px] font-semibold leading-none text-[#0b0b0c] sm:text-[28px] lg:text-3xl">{value}</div>
      </CardContent>
    </Card>
  );
}

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, isError, error, refetch } = useInventoryCatalog();
  const [searchInput, setSearchInput] = useState("");
  const [typeFilter, setTypeFilter] = useState<InventoryTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<InventoryStatusFilter>("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>("all");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [dialogVersion, setDialogVersion] = useState(0);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateSuccess, setUpdateSuccess] = useState<string | null>(null);
  const [arrivalItem, setArrivalItem] = useState<InventoryItem | null>(null);
  const [receivedQuantity, setReceivedQuantity] = useState("");
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [movementItem, setMovementItem] = useState<InventoryItem | null>(null);

  const stockMutation = useMutation({
    mutationFn: async (payload: { item: InventoryItem; stock: number }) => {
      if (payload.item.type === "product") {
        return productService.updateProduct(payload.item.id, { stock: payload.stock });
      }

      return comboService.updateCombo(payload.item.id, { stock: payload.stock });
    },
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-combos"] });
      await queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY });
      await queryClient.invalidateQueries({
        queryKey: [variables.item.type === "product" ? "admin-product" : "admin-combo", variables.item.id],
      });
    },
  });

  const arrivalMutation = useMutation({
    mutationFn: async (payload: { item: InventoryItem; actualReceivedQuantity: number }) =>
      productService.markPreOrderArrived(payload.item.id, {
        actualReceivedQuantity: payload.actualReceivedQuantity,
      }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      await queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["admin-product", variables.item.id] });
    },
  });

  const inventoryItems = useMemo(() => {
    const defaultLowStockThreshold = data?.settings.defaultLowStockThreshold ?? 5;
    const products = normalizeProducts(data?.products ?? [], defaultLowStockThreshold);
    const combos = normalizeCombos(data?.combos ?? [], defaultLowStockThreshold);
    const rows = [...products, ...combos];

    return rows.sort((left, right) => {
      const statusRank = (item: InventoryItem) => {
        const status = getInventoryStockStatus(item.stock, item.effectiveLowStockThreshold);
        if (status === "Out of Stock") return 0;
        if (status === "Low Stock") return 1;
        return 2;
      };

      const rankDelta = statusRank(left) - statusRank(right);
      if (rankDelta !== 0) return rankDelta;
      return left.name.localeCompare(right.name);
    });
  }, [data?.combos, data?.products, data?.settings.defaultLowStockThreshold]);

  const filteredItems = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();

    return inventoryItems.filter((item) => {
      const matchesSearch =
        !query ||
        item.searchText.includes(query) ||
        item.type.includes(query) ||
        item.context.toLowerCase().includes(query);

      const matchesType = typeFilter === "all" || item.type === typeFilter;
      const matchesAvailability =
        availabilityFilter === "all" ||
        (availabilityFilter === "pre_order" ? isPreOrderItem(item) : !isPreOrderItem(item));
      const itemStatus = getStatusFilterValue(item.stock, item.effectiveLowStockThreshold);
      const matchesStatus =
        statusFilter === "all" ||
        (!isPreOrderItem(item) && itemStatus === statusFilter) ||
        (statusFilter === "restock-needed" && !isPreOrderItem(item) && needsRestock(item));

      return matchesSearch && matchesType && matchesAvailability && matchesStatus;
    });
  }, [availabilityFilter, debouncedSearch, inventoryItems, statusFilter, typeFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const summary = useMemo(() => {
    return inventoryItems.reduce(
      (accumulator, item) => {
        accumulator.total += 1;
        const status = isPreOrderItem(item)
          ? "Pre-order"
          : getInventoryStockStatus(item.stock, item.effectiveLowStockThreshold);
        if (status === "Pre-order") return accumulator;
        if (status === "Out of Stock") accumulator.outOfStock += 1;
        else if (status === "Low Stock") accumulator.lowStock += 1;
        else accumulator.inStock += 1;
        return accumulator;
      },
      { total: 0, inStock: 0, lowStock: 0, outOfStock: 0 },
    );
  }, [inventoryItems]);

  const hasFilters = Boolean(debouncedSearch || typeFilter !== "all" || statusFilter !== "all" || availabilityFilter !== "all");

  const closeDialog = () => {
    if (!stockMutation.isPending) {
      setSelectedItem(null);
      setUpdateError(null);
    }
  };

  async function handleSaveStock(stock: number) {
    if (!selectedItem) {
      return;
    }

    setUpdateError(null);
    setUpdateSuccess(null);

    try {
      await stockMutation.mutateAsync({ item: selectedItem, stock });
      setSelectedItem(null);
      setUpdateSuccess(`${selectedItem.name} stock updated successfully.`);
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to update stock.");
      setUpdateError(message);
    }
  }

  function openStockDialog(item: InventoryItem) {
    setSelectedItem(item);
    setDialogVersion((current) => current + 1);
    setUpdateError(null);
    setUpdateSuccess(null);
  }

  async function handleMarkArrived() {
    if (!arrivalItem) return;
    const actualReceivedQuantity = Number(receivedQuantity);
    setUpdateError(null);
    setUpdateSuccess(null);

    if (!Number.isInteger(actualReceivedQuantity) || actualReceivedQuantity < 0) {
      setUpdateError("Actual quantity received must be a non-negative whole number.");
      return;
    }

    try {
      await arrivalMutation.mutateAsync({ item: arrivalItem, actualReceivedQuantity });
      setUpdateSuccess(`${arrivalItem.name} marked arrived successfully.`);
      setArrivalItem(null);
      setReceivedQuantity("");
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to mark pre-order arrived.");
      setUpdateError(message);
    }
  }

  return (
    <AdminPage>
      <PageHeader
        title="Inventory"
        description="Monitor stock levels and restock priorities."
        action={
          <Button type="button" variant="outline" asChild>
            <Link href="/inventory/ledger">
              <BookOpen className="h-4 w-4" />
              Inventory Ledger
            </Link>
          </Button>
        }
      />

      <section className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, index) => (
            <Card key={index}>
              <CardContent className="p-5 sm:p-6">
                <div className="h-10 w-10 animate-pulse rounded-xl bg-[#ebebe8]" />
                <div className="mt-5 h-4 w-28 animate-pulse rounded bg-[#ebebe8]" />
                <div className="mt-3 h-8 w-20 animate-pulse rounded bg-[#ebebe8]" />
              </CardContent>
            </Card>
          ))
          : [
            { label: "Total Items", value: summary.total, tone: "pink" as const, icon: Warehouse },
            { label: "In Stock", value: summary.inStock, tone: "success" as const, icon: Package },
            { label: "Low Stock", value: summary.lowStock, tone: "warning" as const, icon: AlertTriangle },
            { label: "Out of Stock", value: summary.outOfStock, tone: "danger" as const, icon: Boxes },
          ].map((item) => <KpiCard key={item.label} {...item} />)}
      </section>

      <AdminFilterBar className="xl:[&>div]:grid-cols-4">
        <AdminField label="Search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#55555b]" />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name, brand, or bundle label"
              className="pl-9"
            />
          </div>
        </AdminField>
        <AdminField label="Type">
          <AdminSelect value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as InventoryTypeFilter)}>
            <option value="all">Product / Combo</option>
            <option value="product">Product</option>
            <option value="combo">Combo</option>
          </AdminSelect>
        </AdminField>
        <AdminField label="Stock status">
          <AdminSelect value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as InventoryStatusFilter)}>
            <option value="all">All stock</option>
            <option value="in-stock">In Stock</option>
            <option value="low-stock">Low Stock</option>
            <option value="out-of-stock">Out of Stock</option>
            <option value="restock-needed">Restock Needed</option>
          </AdminSelect>
        </AdminField>
        <AdminField label="Availability">
          <AdminSelect value={availabilityFilter} onChange={(event) => setAvailabilityFilter(event.target.value as AvailabilityFilter)}>
            <option value="all">All availability</option>
            <option value="in_stock">In Stock</option>
            <option value="pre_order">Pre-order</option>
          </AdminSelect>
        </AdminField>
      </AdminFilterBar>

      <Card>
        <CardContent className="space-y-4">
          {isError ? (
            <AdminAlert title="Unable to load inventory" tone="danger">
              {error.message || "The inventory API returned an error."}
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
                    <TableHead>Type</TableHead>
                    <TableHead>Brand</TableHead>
                    <TableHead>Current Stock</TableHead>
                    <TableHead>Threshold / Remaining</TableHead>
                    <TableHead>Stock Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <InventoryTableSkeleton />
              </Table>
            </AdminTableShell>
          ) : inventoryItems.length > 0 ? (
            <>
              {isFetching ? <div className="text-xs text-[#55555b]">Updating inventory...</div> : null}
              {hasFilters && filteredItems.length === 0 ? (
                <EmptyState
                  title="No matching inventory items"
                  description="Try a different search term or clear the filters."
                />
              ) : (
                <>
                  <AdminTableShell className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Brand</TableHead>
                          <TableHead>Current Stock</TableHead>
                          <TableHead>Threshold / Remaining</TableHead>
                          <TableHead>Stock Status</TableHead>
                          <TableHead>Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredItems.map((item) => {
                          const needsAttention = !isPreOrderItem(item) && needsRestock(item);
                          const preOrder = item.preOrder;

                          return (
                            <TableRow key={`${item.type}-${item.id}`} className={needsAttention ? "bg-[#ffffff]" : undefined}>
                              <TableCell>
                                <div className="flex min-w-[220px] items-center gap-3">
                                  <InventoryThumb item={item} />
                                  <div className="min-w-0">
                                    <div className="truncate font-semibold text-[#0b0b0c]">{item.name}</div>
                                    <div className="mt-1 text-xs text-[#55555b]">
                                      {formatCurrency(item.price)} / Updated {formatDate(item.lastUpdated)}
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-col items-start gap-1.5">
                                  <Badge variant="outline">{titleCase(item.type)}</Badge>
                                  {isPreOrderItem(item) ? <Badge variant="outline">PRE-ORDER</Badge> : null}
                                </div>
                              </TableCell>
                              <TableCell className="text-[#55555b]">{item.context}</TableCell>
                              <TableCell className="font-semibold text-[#0b0b0c]">
                                {item.stock}
                                {isPreOrderItem(item) ? (
                                  <div className="mt-1 text-xs font-medium text-[#55555b]">
                                    Booked {preOrder?.reservedQuantity ?? 0} / {preOrder?.quantityLimit ?? 0}
                                  </div>
                                ) : null}
                              </TableCell>
                              <TableCell className="font-semibold text-[#0b0b0c]">
                                {isPreOrderItem(item) ? preOrder?.remainingQuantity ?? 0 : item.effectiveLowStockThreshold}
                                {isPreOrderItem(item) ? (
                                  <div className="mt-1 text-xs font-medium text-[#55555b]">
                                    Arrival {formatDate(preOrder?.expectedArrivalDate)}
                                  </div>
                                ) : null}
                              </TableCell>
                              <TableCell><StockStatusCell item={item} /></TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-2">
                                  <Button type="button" variant="outline" size="sm" onClick={() => openStockDialog(item)}>
                                    Update Stock
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setMovementItem(item);
                                      setUpdateError(null);
                                      setUpdateSuccess(null);
                                    }}
                                  >
                                    Record Movement
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setHistoryItem(item);
                                      setUpdateError(null);
                                      setUpdateSuccess(null);
                                    }}
                                  >
                                    History
                                  </Button>
                                  {isPreOrderItem(item) && preOrder?.status !== "arrived" ? (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setArrivalItem(item);
                                        setReceivedQuantity(String(preOrder?.quantityLimit ?? ""));
                                        setUpdateError(null);
                                        setUpdateSuccess(null);
                                      }}
                                    >
                                      Mark Arrived
                                    </Button>
                                  ) : null}
                                  {isPreOrderItem(item) ? (
                                    <span className="text-xs font-medium capitalize text-[#55555b]">
                                      {preOrder?.status ?? "accepting"}
                                    </span>
                                  ) : null}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </AdminTableShell>

                  <AdminMobileList>
                    {filteredItems.map((item) => {
                      return (
                        <AdminMobileRow key={`${item.type}-${item.id}`} className="space-y-4">
                          <div className="flex items-start gap-3">
                            <InventoryThumb item={item} />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-semibold text-[#0b0b0c]">{item.name}</div>
                              <div className="mt-1 truncate text-xs text-[#55555b]">{titleCase(item.type)} / {item.context}</div>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <StockStatusCell item={item} />
                                {isPreOrderItem(item) ? <Badge variant="outline">PRE-ORDER</Badge> : null}
                                <span className="text-xs font-semibold text-[#0b0b0c]">{item.stock} stock</span>
                                <span className="text-xs font-medium text-[#55555b]">Threshold {item.effectiveLowStockThreshold}</span>
                              </div>
                              {isPreOrderItem(item) ? (
                                <div className="mt-2 text-xs text-[#55555b]">
                                  Booked {item.preOrder?.reservedQuantity ?? 0} / {item.preOrder?.quantityLimit ?? 0} · Remaining {item.preOrder?.remainingQuantity ?? 0} · Arrival {formatDate(item.preOrder?.expectedArrivalDate)}
                                </div>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="text-sm font-semibold text-[#0b0b0c]">{formatCurrency(item.price)}</div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button type="button" variant="outline" size="sm" onClick={() => openStockDialog(item)}>
                                Update Stock
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setMovementItem(item);
                                  setUpdateError(null);
                                  setUpdateSuccess(null);
                                }}
                              >
                                Movement
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setHistoryItem(item);
                                  setUpdateError(null);
                                  setUpdateSuccess(null);
                                }}
                              >
                                History
                              </Button>
                            </div>
                          </div>
                        </AdminMobileRow>
                      );
                    })}
                  </AdminMobileList>
                </>
              )}
            </>
          ) : (
            <EmptyState
              title="No inventory items found"
              description="The product and combo catalogs are currently empty."
            />
          )}
        </CardContent>
      </Card>

      {updateSuccess ? <AdminAlert tone="success">{updateSuccess}</AdminAlert> : null}

      <StockDialog
        key={`${selectedItem?.type ?? "closed"}-${selectedItem?.id ?? "none"}-${dialogVersion}`}
        open={Boolean(selectedItem)}
        title={selectedItem ? `Update stock for ${selectedItem.name}` : "Update stock"}
        currentStock={selectedItem?.stock ?? 0}
        isSaving={stockMutation.isPending}
        error={updateError}
        onCancel={closeDialog}
        onSave={handleSaveStock}
      />
      {movementItem ? (
        <InventoryActionDialog
          key={`movement-${movementItem.type}-${movementItem.id}`}
          target={{
            id: movementItem.id,
            type: movementItem.type,
            name: movementItem.name,
            stock: movementItem.stock,
          }}
          onClose={() => setMovementItem(null)}
          onSuccess={(message) => {
            setMovementItem(null);
            setUpdateSuccess(message);
          }}
        />
      ) : null}
      {historyItem ? (
        <InventoryHistoryDialog
          key={`history-${historyItem.type}-${historyItem.id}`}
          target={{
            id: historyItem.id,
            type: historyItem.type,
            name: historyItem.name,
            stock: historyItem.stock,
            effectiveLowStockThreshold: historyItem.effectiveLowStockThreshold,
          }}
          onClose={() => setHistoryItem(null)}
        />
      ) : null}
      {arrivalItem ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 px-4 py-6 sm:items-center">
          <div className="w-full max-h-[calc(100dvh-3rem)] max-w-md overflow-y-auto rounded-2xl border border-border bg-white p-5 shadow-lg">
            <h2 className="text-base font-semibold text-[#0b0b0c]">Mark Pre-order Arrived</h2>
            <p className="mt-2 text-sm text-[#55555b]">{arrivalItem.name}</p>
            <div className="mt-4 space-y-2">
              <label className="text-sm font-medium">Actual Quantity Received</label>
              <Input
                type="number"
                min="0"
                step="1"
                value={receivedQuantity}
                onChange={(event) => setReceivedQuantity(event.target.value)}
              />
              <p className="text-xs text-[#55555b]">
                Booked {arrivalItem.preOrder?.reservedQuantity ?? 0}. Sellable stock becomes received minus booked.
              </p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setArrivalItem(null)} disabled={arrivalMutation.isPending}>
                Cancel
              </Button>
              <Button type="button" onClick={handleMarkArrived} disabled={arrivalMutation.isPending}>
                {arrivalMutation.isPending ? "Saving..." : "Confirm Arrival"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </AdminPage>
  );
}
