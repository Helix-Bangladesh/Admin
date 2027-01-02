"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Hash, Loader2, RefreshCw, Upload } from "lucide-react";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { addAdminToast } from "@/lib/admin-toast";
import { formatApiError } from "@/lib/api-errors";
import type { CubexoSerialImportResult, CubexoSerialStatus } from "@/lib/types/cubexo-warranty";
import { cubexoWarrantyService } from "@/services/cubexo-warranty.service";
import { CubexoStatusBadge } from "./cubexo-status-badge";
import { formatCubexoDateTime } from "./utils";

const SERIAL_STATUSES: CubexoSerialStatus[] = ["Available", "Registered", "Suspended", "Invalid"];
const EDITABLE_STATUSES: Exclude<CubexoSerialStatus, "Registered">[] = ["Available", "Suspended", "Invalid"];

export function CubexoSerialManager() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [status, setStatus] = useState<CubexoSerialStatus | "all">("all");
  const [page, setPage] = useState(1);

  const [addProductId, setAddProductId] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const [importProductId, setImportProductId] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<CubexoSerialImportResult | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const productsQuery = useQuery({
    queryKey: ["cubexo-warranty", "products", "options"],
    queryFn: () => cubexoWarrantyService.listProducts({ status: "all", page: 1, limit: 100 }),
  });
  const products = productsQuery.data?.items ?? [];

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["cubexo-warranty", "serials", { debouncedSearch, productId, status, page }],
    queryFn: () =>
      cubexoWarrantyService.listSerials({
        search: debouncedSearch || undefined,
        productId: productId || undefined,
        status,
        page,
        limit: 25,
      }),
    placeholderData: keepPreviousData,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      cubexoWarrantyService.createSerial({
        productId: addProductId,
        serialNumber: serialNumber.trim().toUpperCase(),
      }),
    onSuccess: (created) => {
      setSerialNumber("");
      setAddError(null);
      void queryClient.invalidateQueries({ queryKey: ["cubexo-warranty"] });
      addAdminToast(`Serial ${created.serialNumber} added`);
    },
    onError: (createError) => setAddError(formatApiError(createError, "Could not add the serial number")),
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      if (!importFile) throw new Error("Choose a CSV file first.");
      return cubexoWarrantyService.importSerials(importProductId, await importFile.text());
    },
    onSuccess: (result) => {
      setImportResult(result);
      setImportError(null);
      setImportFile(null);
      setFileInputKey((current) => current + 1);
      void queryClient.invalidateQueries({ queryKey: ["cubexo-warranty"] });
      addAdminToast(`${result.inserted} serial number${result.inserted === 1 ? "" : "s"} imported`);
    },
    onError: (uploadError) => {
      setImportResult(null);
      setImportError(formatApiError(uploadError, "Could not import the CSV file"));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: Exclude<CubexoSerialStatus, "Registered"> }) =>
      cubexoWarrantyService.updateSerialStatus(id, next),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["cubexo-warranty"] });
      addAdminToast(`Serial ${updated.serialNumber} marked ${updated.status}`);
    },
    onError: (statusError) => addAdminToast(formatApiError(statusError, "Could not update serial status"), "error"),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(data?.totalPages ?? 1, 1);
  const hasFilters = debouncedSearch !== "" || productId !== "" || status !== "all";
  const addProduct = products.find((product) => product.id === addProductId);
  const importProduct = products.find((product) => product.id === importProductId);

  const submitAdd = (event: FormEvent) => {
    event.preventDefault();
    setAddError(null);
    if (!addProductId) {
      setAddError("Select the product this serial number belongs to.");
      return;
    }
    const normalized = serialNumber.trim().toUpperCase();
    if (!normalized) {
      setAddError("Enter a serial number.");
      return;
    }
    createMutation.mutate();
  };

  const submitImport = (event: FormEvent) => {
    event.preventDefault();
    setImportError(null);
    setImportResult(null);
    if (!importProductId) {
      setImportError("Select the product these serial numbers belong to.");
      return;
    }
    if (!importFile) {
      setImportError("Choose a CSV file first.");
      return;
    }
    if (importFile.size > 500_000) {
      setImportError("CSV file is too large. The maximum upload size is 500 KB.");
      return;
    }
    if (importFile.size === 0) {
      setImportError("The selected CSV file is empty.");
      return;
    }
    importMutation.mutate();
  };

  const handleStatusChange = (serialId: string, serialLabel: string, next: Exclude<CubexoSerialStatus, "Registered">) => {
    if (
      next === "Invalid" &&
      !window.confirm(
        `Mark serial ${serialLabel} as Invalid? It will no longer be accepted for warranty registration.`,
      )
    ) {
      return;
    }
    statusMutation.mutate({ id: serialId, next });
  };

  return (
    <AdminPage>
      <PageHeader
        title="Authorized Serial Numbers"
        description="Only serial numbers listed here can be registered for CUBEXO HITECH warranty. Add serials one at a time or import a CSV batch, and control whether each serial is available."
      />

      {productsQuery.isSuccess && products.length === 0 ? (
        <AdminAlert title="Add a product first" tone="info">
          Serial numbers must belong to a warranty product.{" "}
          <Link href="/cubexo-warranty/products" className="font-semibold underline underline-offset-4">
            Create a warranty product
          </Link>{" "}
          before adding authorized serials.
        </AdminAlert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Add a single serial number</CardTitle>
            <CardDescription>
              Each serial must be unique and belongs to one product. New serials start as Available.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitAdd} className="space-y-4">
              {addError ? <AdminAlert title="Serial not added">{addError}</AdminAlert> : null}
              <AdminField label="Product *">
                <AdminSelect
                  value={addProductId}
                  disabled={products.length === 0}
                  onChange={(event) => {
                    setAddProductId(event.target.value);
                    setAddError(null);
                  }}
                >
                  <option value="">{products.length === 0 ? "No products available" : "Select product"}</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.productName}
                      {product.productModel ? ` — ${product.productModel}` : ""}
                      {product.isActive ? "" : " (inactive)"}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label="Serial number *">
                <Input
                  required
                  value={serialNumber}
                  maxLength={60}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={addProduct?.serialNumberPrefix ? `${addProduct.serialNumberPrefix}-000001` : "e.g. HLX-AU-000001"}
                  onChange={(event) => setSerialNumber(event.target.value.toUpperCase())}
                />
              </AdminField>
              {addProduct ? (
                <p className="-mt-1 text-xs leading-5 text-ink-muted">
                  {addProduct.serialNumberPrefix
                    ? `This product requires serials to start with ${addProduct.serialNumberPrefix}.`
                    : "This product does not require a serial prefix."}{" "}
                  3–60 characters using letters, numbers, dots, underscores, slashes or hyphens.
                </p>
              ) : null}
              <Button type="submit" disabled={createMutation.isPending || products.length === 0}>
                {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Hash className="h-4 w-4" />}
                Add authorized serial
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Import serial numbers from CSV</CardTitle>
            <CardDescription>
              Upload a .csv file containing one serial number per row. An optional header row is
              ignored, and only the first column is read. Up to 5,000 new serials per import.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitImport} className="space-y-4">
              {importError ? <AdminAlert title="Import failed">{importError}</AdminAlert> : null}
              {importResult ? (
                <AdminAlert title="Import completed" tone="success">
                  <span className="grid gap-x-6 gap-y-1 text-ink-soft sm:grid-cols-2">
                    <span>Total data rows: <strong className="text-ink">{importResult.totalRows}</strong></span>
                    <span>Added: <strong className="text-ink">{importResult.inserted}</strong></span>
                    <span>Already existed: <strong className="text-ink">{importResult.existingDuplicates}</strong></span>
                    <span>Duplicates in file: <strong className="text-ink">{importResult.duplicatesInFile}</strong></span>
                    <span>Invalid rows: <strong className="text-ink">{importResult.invalidRows}</strong></span>
                    <span>Prefix mismatches: <strong className="text-ink">{importResult.prefixMismatches}</strong></span>
                  </span>
                </AdminAlert>
              ) : null}
              <AdminField label="Product *">
                <AdminSelect
                  value={importProductId}
                  disabled={products.length === 0}
                  onChange={(event) => {
                    setImportProductId(event.target.value);
                    setImportError(null);
                  }}
                >
                  <option value="">{products.length === 0 ? "No products available" : "Select product"}</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.productName}
                      {product.productModel ? ` — ${product.productModel}` : ""}
                      {product.isActive ? "" : " (inactive)"}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label="CSV file *">
                <Input
                  key={fileInputKey}
                  type="file"
                  accept=".csv,text/csv,text/plain"
                  className="h-auto py-2 file:mr-3 file:rounded-full file:border-0 file:bg-accent-pale file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-accent-dark"
                  onChange={(event) => {
                    setImportFile(event.target.files?.[0] ?? null);
                    setImportError(null);
                    setImportResult(null);
                  }}
                />
              </AdminField>
              {importFile ? (
                <p className="-mt-1 text-xs text-ink-muted">
                  Selected: {importFile.name} ({Math.max(1, Math.round(importFile.size / 1024))} KB)
                </p>
              ) : null}
              {importProduct?.serialNumberPrefix ? (
                <p className="-mt-1 text-xs leading-5 text-ink-muted">
                  Serials that do not start with {importProduct.serialNumberPrefix} are skipped and
                  reported as prefix mismatches.
                </p>
              ) : null}
              <Button type="submit" disabled={importMutation.isPending || products.length === 0}>
                {importMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Import CSV
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="admin-glass rounded-[26px] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <AdminField label="Search" className="xl:col-span-2">
            <Input
              type="search"
              value={searchInput}
              placeholder="Serial number, product or model"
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
                </option>
              ))}
            </AdminSelect>
          </AdminField>
          <AdminField label="Status">
            <AdminSelect
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as CubexoSerialStatus | "all");
                setPage(1);
              }}
            >
              <option value="all">All statuses</option>
              {SERIAL_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>{isFetching && !isLoading ? "Refreshing results…" : `${total} serial${total === 1 ? "" : "s"} found`}</span>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setDebouncedSearch("");
                setProductId("");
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
        <AdminAlert title="Unable to load serial numbers">
          {formatApiError(error, "The server did not answer.")}
          <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        </AdminAlert>
      ) : isLoading ? (
        <div className="admin-glass flex items-center gap-3 rounded-[26px] px-5 py-10 text-sm text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading serial numbers...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No serial numbers match these filters" : "No authorized serial numbers yet"}
          description={
            hasFilters
              ? "Try a different search, product or status filter."
              : "Add authorized serial numbers above. Without an authorized serial, customers cannot complete warranty registration."
          }
        />
      ) : (
        <AdminTableShell>
          <table className="hidden w-full min-w-[920px] text-left text-sm md:table">
            <thead>
              <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                <th className="px-4 py-3 font-semibold">Serial number</th>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Added</th>
                <th className="px-4 py-3 font-semibold">Update status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((serial) => {
                const updating = statusMutation.isPending && statusMutation.variables?.id === serial.id;
                return (
                  <tr key={serial.id} className="align-top transition-colors hover:bg-surface-hover">
                    <td className="px-4 py-4">
                      <p className="break-all font-mono text-xs font-semibold text-ink">{serial.serialNumber}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-ink">{serial.productName}</p>
                      {serial.productModel ? <p className="mt-1 text-xs text-ink-soft">{serial.productModel}</p> : null}
                    </td>
                    <td className="px-4 py-4">
                      <CubexoStatusBadge label={serial.status} />
                      {serial.status === "Registered" ? (
                        <p className="mt-1.5 text-[11px] text-ink-muted">Managed from its warranty registration</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-4 text-xs text-ink-soft">{formatCubexoDateTime(serial.createdAt)}</td>
                    <td className="px-4 py-4">
                      {serial.status === "Registered" ? (
                        <span className="text-xs text-ink-muted">Locked</span>
                      ) : (
                        <AdminSelect
                          aria-label={`Status for serial ${serial.serialNumber}`}
                          className="h-9 min-w-[136px]"
                          value={serial.status}
                          disabled={updating}
                          onChange={(event) =>
                            handleStatusChange(
                              serial.id,
                              serial.serialNumber,
                              event.target.value as Exclude<CubexoSerialStatus, "Registered">,
                            )
                          }
                        >
                          {EDITABLE_STATUSES.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </AdminSelect>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <AdminMobileList>
            {items.map((serial) => {
              const updating = statusMutation.isPending && statusMutation.variables?.id === serial.id;
              return (
                <AdminMobileRow key={serial.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-all font-mono text-xs font-semibold text-ink">{serial.serialNumber}</p>
                      <p className="mt-1 text-sm text-ink-soft">
                        {serial.productName}
                        {serial.productModel ? ` · ${serial.productModel}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">Added {formatCubexoDateTime(serial.createdAt)}</p>
                    </div>
                    <CubexoStatusBadge label={serial.status} />
                  </div>
                  <div className="mt-3">
                    {serial.status === "Registered" ? (
                      <p className="text-xs text-ink-muted">
                        Registered serials are locked and managed from their warranty registration.
                      </p>
                    ) : (
                      <AdminField label="Update status">
                        <AdminSelect
                          value={serial.status}
                          disabled={updating}
                          onChange={(event) =>
                            handleStatusChange(
                              serial.id,
                              serial.serialNumber,
                              event.target.value as Exclude<CubexoSerialStatus, "Registered">,
                            )
                          }
                        >
                          {EDITABLE_STATUSES.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </AdminSelect>
                      </AdminField>
                    )}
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
    </AdminPage>
  );
}
