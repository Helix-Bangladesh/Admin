"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  AdminAlert,
  AdminMobileList,
  AdminTableShell,
} from "@/components/admin-ui";
import { BrandMobileRow, BrandRow, type BrandToggleField } from "@/components/brands/brand-row";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useBrands,
  useBulkDeleteBrands,
  useDeleteBrand,
  useReorderBrands,
  useUpdateBrand,
} from "@/hooks/use-brands";
import { addAdminToast } from "@/lib/admin-toast";
import { formatApiError } from "@/lib/api-errors";
import type { Brand, BrandUpdateInput } from "@/lib/types/brand";

const COLUMNS: { key: string; label: string; className?: string }[] = [
  { key: "logo", label: "Logo" },
  { key: "name", label: "Name" },
  { key: "slug", label: "Slug" },
  { key: "order", label: "Order" },
  { key: "showInNavbar", label: "Navbar" },
  { key: "showInMarquee", label: "Marquee" },
  { key: "visible", label: "Visible" },
];

/**
 * The header tick: select all, or clear.
 *
 * `indeterminate` is not an HTML attribute — it exists only on the DOM node, so it
 * takes a ref and an effect. Leaving it out is an accessibility bug, not a missing
 * flourish: with four of thirty rows ticked, an unticked box announces "nothing is
 * selected" and a ticked one claims "everything is".
 */
function SelectAllCheckbox({
  checked,
  indeterminate,
  onChange,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: (isSelected: boolean) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      className="h-4 w-4 accent-[#e5161d]"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      aria-label="Select all brands"
    />
  );
}

/**
 * The brand list: one row per brand, ordered as the API returns it (by `order`).
 *
 * Not paginated, unlike products. This is a curated list of a few dozen rows that
 * is *reordered* rather than searched — pagination would split a drag-free move
 * across a page boundary and leave the admin unable to move a row past the edge.
 */
export function BrandTable() {
  const { data, isLoading, isError, error, refetch } = useBrands();
  const updateBrand = useUpdateBrand();
  const deleteBrand = useDeleteBrand();
  const bulkDelete = useBulkDeleteBrands();
  const reorderBrands = useReorderBrands();

  const [pendingDelete, setPendingDelete] = useState<Brand | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);

  const brands = data ?? [];

  // Derived from the live list instead of stored beside it: a brand that vanishes
  // (deleted here, or in another tab) drops out of the selection on its own, so the
  // bar below can never count rows that are no longer on screen. The selection also
  // survives reordering and toggles for free, because it is held by id.
  const selectedBrands = brands.filter((brand) => selectedIds.includes(brand.id));
  const allSelected = brands.length > 0 && selectedBrands.length === brands.length;
  const someSelected = selectedBrands.length > 0 && !allSelected;

  const previewNames = selectedBrands
    .slice(0, 3)
    .map((brand) => brand.name)
    .join(", ");
  const remainingCount = selectedBrands.length - 3;
  const bulkDescription =
    `Permanently delete ${selectedBrands.length} brand${selectedBrands.length === 1 ? "" : "s"}` +
    `${previewNames ? `: ${previewNames}` : ""}` +
    (remainingCount > 0 ? ` and ${remainingCount} more` : "") +
    ". Products keep their brand name, but these brands disappear from the dropdown, the marquee and the /brands page.";

  /**
   * Move one row by one place, then send the WHOLE list.
   *
   * The payload is the entire reordered id list rather than the two swapped rows,
   * because that is what the endpoint takes — and because it makes the request
   * idempotent: whatever state the list is in, the result is the order on screen.
   */
  function move(id: string, delta: -1 | 1) {
    const index = brands.findIndex((brand) => brand.id === id);
    const target = index + delta;

    if (index === -1 || target < 0 || target >= brands.length) {
      return;
    }

    const next = [...brands];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);

    reorderBrands.mutate(next.map((brand) => brand.id), {
      onError: (mutationError) => addAdminToast(formatApiError(mutationError), "error"),
    });
  }

  function toggle(brand: Brand, field: BrandToggleField, value: boolean) {
    // Written out rather than `{ [field]: value }`: a computed key infers an index
    // signature, which is not assignable to the payload type — and naming each
    // field keeps a typo in `field` a compile error.
    const payload: BrandUpdateInput =
      field === "showInNavbar"
        ? { showInNavbar: value }
        : field === "showInMarquee"
          ? { showInMarquee: value }
          : { visible: value };

    updateBrand.mutate(
      { id: brand.id, payload },
      { onError: (mutationError) => addAdminToast(formatApiError(mutationError), "error") },
    );
  }

  async function confirmDelete() {
    if (!pendingDelete) {
      return;
    }

    const name = pendingDelete.name;

    try {
      await deleteBrand.mutateAsync(pendingDelete.id);
      addAdminToast(`Deleted ${name}`);
    } catch (mutationError) {
      addAdminToast(formatApiError(mutationError), "error");
    } finally {
      setPendingDelete(null);
    }
  }

  function setSelected(id: string, isSelected: boolean) {
    setSelectedIds((current) => {
      if (isSelected) {
        return current.includes(id) ? current : [...current, id];
      }

      return current.filter((value) => value !== id);
    });
  }

  function toggleAll(isSelected: boolean) {
    setSelectedIds(isSelected ? brands.map((brand) => brand.id) : []);
  }

  async function confirmBulkDelete() {
    // Snapshot: invalidating the cache re-renders the list while requests are out.
    const targets = selectedBrands;

    if (targets.length === 0) {
      setIsBulkConfirmOpen(false);
      return;
    }

    try {
      const { deletedIds, failedIds } = await bulkDelete.mutateAsync(
        targets.map((brand) => brand.id),
      );

      if (failedIds.length === 0) {
        addAdminToast(`Deleted ${deletedIds.length} brand${deletedIds.length === 1 ? "" : "s"}`);
      } else {
        // Partial failure, said out loud. The rows that went are gone; reporting a
        // flat "failed" would send the admin looking for brands that no longer exist.
        const failedNames = targets
          .filter((brand) => failedIds.includes(brand.id))
          .map((brand) => brand.name)
          .join(", ");

        addAdminToast(
          `Deleted ${deletedIds.length} of ${targets.length}. Still there: ${failedNames}`,
          "error",
        );
      }

      // Only the failures stay ticked, so the same button retries exactly those.
      setSelectedIds(failedIds);
    } catch (mutationError) {
      addAdminToast(formatApiError(mutationError), "error");
    } finally {
      setIsBulkConfirmOpen(false);
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading brands...
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <AdminAlert title="Unable to load brands">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{error?.message || "The brands API returned an error."}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </AdminAlert>
    );
  }

  if (brands.length === 0) {
    return (
      <EmptyState
        title="No brands yet"
        description="Brands drive the storefront's brand dropdown, its logo marquee and the /brands page. Add the first one to get started."
      />
    );
  }

  const rowProps = (brand: Brand, index: number) => ({
    brand,
    index,
    total: brands.length,
    onMove: move,
    onToggle: toggle,
    onDelete: setPendingDelete,
    isSelected: selectedIds.includes(brand.id),
    onSelectChange: setSelected,
    isBusy: reorderBrands.isPending,
  });

  return (
    <>
      {/*
        The card styling matches `AdminFilterBar`, but that component is not reused:
        it lays its children out in a fixed 4-column grid, which would scatter this
        label and its buttons into separate columns.
      */}
      {selectedBrands.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e8e8e5] bg-white p-4 shadow-[0_2px_10px_rgba(40,30,25,0.03)] sm:p-5">
          <p className="text-sm text-[#0b0b0c]">
            <span className="font-semibold">{selectedBrands.length}</span>{" "}
            {selectedBrands.length === 1 ? "brand" : "brands"} selected
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" type="button" onClick={() => setSelectedIds([])}>
              Clear selection
            </Button>
            <Button
              variant="destructive"
              size="sm"
              type="button"
              onClick={() => setIsBulkConfirmOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete selected
            </Button>
          </div>
        </div>
      ) : null}

      <div className="hidden md:block">
        <AdminTableShell>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <SelectAllCheckbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={toggleAll}
                  />
                </TableHead>
                {COLUMNS.map((column) => (
                  <TableHead key={column.key} className={column.className}>
                    {column.label}
                  </TableHead>
                ))}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brands.map((brand, index) => (
                <BrandRow key={brand.id} {...rowProps(brand, index)} />
              ))}
            </TableBody>
          </Table>
        </AdminTableShell>
      </div>

      <AdminMobileList className="rounded-2xl border border-[#e8e8e5] bg-white">
        {brands.map((brand, index) => (
          <BrandMobileRow key={brand.id} {...rowProps(brand, index)} />
        ))}
      </AdminMobileList>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete brand"
        description={
          pendingDelete
            ? `Delete "${pendingDelete.name}"? Products keep their brand name, but this brand disappears from the dropdown, the marquee and the /brands page.`
            : ""
        }
        confirmLabel="Delete"
        confirmVariant="destructive"
        isLoading={deleteBrand.isPending}
        loadingLabel="Deleting..."
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={isBulkConfirmOpen && selectedBrands.length > 0}
        title={
          selectedBrands.length === 1 ? "Delete brand" : `Delete ${selectedBrands.length} brands`
        }
        description={bulkDescription}
        confirmLabel={selectedBrands.length === 1 ? "Delete" : `Delete ${selectedBrands.length}`}
        confirmVariant="destructive"
        isLoading={bulkDelete.isPending}
        loadingLabel="Deleting..."
        onConfirm={() => void confirmBulkDelete()}
        onCancel={() => setIsBulkConfirmOpen(false)}
      />
    </>
  );
}

/** The "New brand" action, rendered by the page header. */
export function NewBrandButton() {
  return (
    <Button asChild>
      <Link href="/brands/new">
        <Plus className="h-4 w-4" />
        New brand
      </Link>
    </Button>
  );
}
