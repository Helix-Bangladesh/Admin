"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { Download, Eye, Loader2, RefreshCw } from "lucide-react";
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
import type {
  CubexoRegistrationStatus,
  CubexoWarrantyDisplayStatus,
} from "@/lib/types/cubexo-warranty";
import { cubexoWarrantyService } from "@/services/cubexo-warranty.service";
import { CubexoRegistrationDetailDialog } from "./registration-detail-dialog";
import { CubexoStatusBadge } from "./cubexo-status-badge";
import { formatCubexoDate, formatCubexoDateTime } from "./utils";

type ListMode = "all" | "active" | "expired";

const STATUS_OPTIONS: CubexoRegistrationStatus[] = [
  "Active",
  "Expired",
  "Pending Verification",
  "Under Review",
  "Revoked",
];

const MODE_COPY: Record<ListMode, { title: string; description: string }> = {
  all: {
    title: "All CUBEXO Warranty Registrations",
    description:
      "Every product warranty registered under CUBEXO HITECH. Search by customer, phone, serial or reference, filter records, inspect receipts and manage statuses.",
  },
  active: {
    title: "Active Warranties",
    description:
      "Registrations with a stored Active status whose expiration date is still in the future.",
  },
  expired: {
    title: "Expired Warranties",
    description:
      "Registrations marked Expired or stored as Active whose warranty expiration date has passed.",
  },
};

export function CubexoRegistrationList({ mode }: { mode: ListMode }) {
  const copy = MODE_COPY[mode];
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [status, setStatus] = useState<CubexoRegistrationStatus | "all">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const lockedStatus: CubexoRegistrationStatus | "all" =
    mode === "active" ? "Active" : mode === "expired" ? "Expired" : status;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const filters = {
    search: debouncedSearch || undefined,
    productId: productId || undefined,
    status: lockedStatus,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    page,
    limit: 20,
  };

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["cubexo-warranty", "registrations", mode, filters],
    queryFn: () => cubexoWarrantyService.listRegistrations(filters),
    placeholderData: keepPreviousData,
  });

  const productsQuery = useQuery({
    queryKey: ["cubexo-warranty", "products", "options"],
    queryFn: () => cubexoWarrantyService.listProducts({ status: "all", page: 1, limit: 100 }),
  });

  const exportMutation = useMutation({
    mutationFn: () =>
      cubexoWarrantyService.exportRegistrations({
        search: debouncedSearch || undefined,
        productId: productId || undefined,
        status: lockedStatus,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
    onSuccess: () => addAdminToast("Warranty registrations exported as CSV"),
    onError: (exportError) =>
      addAdminToast(formatApiError(exportError, "Could not export registrations"), "error"),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(data?.totalPages ?? 1, 1);
  const products = productsQuery.data?.items ?? [];
  const hasFilters =
    debouncedSearch !== "" || productId !== "" || dateFrom !== "" || dateTo !== "" || lockedStatus !== "all";

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setProductId("");
    setDateFrom("");
    setDateTo("");
    setStatus("all");
    setPage(1);
  };

  return (
    <AdminPage>
      <PageHeader
        title={copy.title}
        description={copy.description}
        action={
          <Button
            type="button"
            variant="outline"
            disabled={exportMutation.isPending}
            onClick={() => exportMutation.mutate()}
          >
            {exportMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Export CSV
          </Button>
        }
      />

      <div className="admin-glass rounded-[26px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          <AdminField label="Search" className="xl:col-span-2">
            <Input
              type="search"
              value={searchInput}
              placeholder="Name, phone, serial, reference or product"
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </AdminField>
          <AdminField label="Product">
            <AdminSelect
              value={productId}
              onChange={(event) => {
                setProductId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All products</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.productName}
                  {product.productModel ? ` — ${product.productModel}` : ""}
                  {product.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
          {mode === "all" ? (
            <AdminField label="Status">
              <AdminSelect
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as CubexoRegistrationStatus | "all");
                  setPage(1);
                }}
              >
                <option value="all">All statuses</option>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
          ) : null}
          <AdminField label="Registered from">
            <Input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
            />
          </AdminField>
          <AdminField label="Registered to">
            <Input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
            />
          </AdminField>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            {isFetching && !isLoading ? "Refreshing results…" : `${total} registration${total === 1 ? "" : "s"} found`}
          </span>
          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="font-semibold text-accent-dark underline decoration-line underline-offset-4 hover:text-ink"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {isError ? (
        <AdminAlert title="Unable to load warranty registrations">
          {formatApiError(error, "The server did not answer.")}
          <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        </AdminAlert>
      ) : isLoading ? (
        <div className="admin-glass flex items-center gap-3 rounded-[26px] px-5 py-10 text-sm text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading registrations...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No registrations match these filters" : "No warranty registrations yet"}
          description={
            hasFilters
              ? "Try clearing the filters or searching with a different name, phone number, serial number or reference."
              : "Customer registrations submitted from the CUBEXO HITECH warranty page will appear here."
          }
        />
      ) : (
        <AdminTableShell>
          <table className="hidden w-full min-w-[1040px] text-left text-sm md:table">
            <thead>
              <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-4 py-3 font-semibold">Registration</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Product / Serial</th>
                <th className="px-4 py-3 font-semibold">Purchase</th>
                <th className="px-4 py-3 font-semibold">Warranty expires</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => (
                <tr key={item.id} className="align-top transition-colors hover:bg-surface-hover">
                  <td className="px-4 py-4">
                    <p className="font-mono text-xs font-semibold text-ink">{item.registrationReference}</p>
                    <p className="mt-1.5 text-xs text-ink-muted">{formatCubexoDateTime(item.createdAt)}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-ink">{item.customerName}</p>
                    <p className="mt-1 text-xs text-ink-soft">{item.phoneNumber}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-ink">{item.productName}</p>
                    {item.productModel ? <p className="mt-1 text-xs text-ink-soft">{item.productModel}</p> : null}
                    <p className="mt-1 break-all font-mono text-[11px] text-ink-muted">{item.serialNumber}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-ink">{formatCubexoDate(item.purchaseDate)}</p>
                    <p className="mt-1 text-xs text-ink-soft">{item.purchaseLocation}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-ink">{formatCubexoDate(item.warrantyExpirationDate)}</p>
                    <p className="mt-1 text-xs text-ink-soft">{item.warrantyDurationMonths} months</p>
                  </td>
                  <td className="px-4 py-4">
                    <CubexoStatusBadge label={item.warrantyStatus as CubexoWarrantyDisplayStatus} />
                    {item.warrantyStatus !== item.registrationStatus ? (
                      <p className="mt-1.5 text-[11px] text-ink-muted">Stored: {item.registrationStatus}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <Button type="button" variant="outline" size="sm" onClick={() => setSelectedId(item.id)}>
                      <Eye className="h-4 w-4" /> View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <AdminMobileList>
            {items.map((item) => (
              <AdminMobileRow key={item.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-all font-mono text-xs font-semibold text-ink">{item.registrationReference}</p>
                    <p className="mt-1 text-xs text-ink-muted">{formatCubexoDateTime(item.createdAt)}</p>
                  </div>
                  <CubexoStatusBadge label={item.warrantyStatus} />
                </div>
                <div className="mt-3 space-y-1 text-sm">
                  <p className="font-medium text-ink">
                    {item.customerName} · <span className="font-normal text-ink-soft">{item.phoneNumber}</span>
                  </p>
                  <p className="text-ink-soft">
                    {item.productName}
                    {item.productModel ? ` · ${item.productModel}` : ""}
                  </p>
                  <p className="break-all font-mono text-[11px] text-ink-muted">{item.serialNumber}</p>
                  <p className="text-xs text-ink-soft">
                    Bought {formatCubexoDate(item.purchaseDate)} · {item.purchaseLocation}
                  </p>
                  <p className="text-xs text-ink-soft">
                    Expires {formatCubexoDate(item.warrantyExpirationDate)} · {item.warrantyDurationMonths} months
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => setSelectedId(item.id)}
                >
                  <Eye className="h-4 w-4" /> View details
                </Button>
              </AdminMobileRow>
            ))}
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

      <CubexoRegistrationDetailDialog registrationId={selectedId} onClose={() => setSelectedId(null)} />
    </AdminPage>
  );
}
