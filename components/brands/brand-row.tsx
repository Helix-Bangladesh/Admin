"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, PencilLine, Trash2 } from "lucide-react";
import { AdminMobileRow } from "@/components/admin-ui";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { Brand } from "@/lib/types/brand";

/** The three booleans the list can flip inline. */
export type BrandToggleField = "showInNavbar" | "showInMarquee" | "visible";

type BrandRowProps = {
  brand: Brand;
  index: number;
  total: number;
  onMove: (id: string, delta: -1 | 1) => void;
  onToggle: (brand: Brand, field: BrandToggleField, value: boolean) => void;
  onDelete: (brand: Brand) => void;
  /** Ticked for a bulk action. Kept in the parent: the selection spans rows. */
  isSelected: boolean;
  onSelectChange: (id: string, isSelected: boolean) => void;
  isBusy: boolean;
};

/**
 * The logo cell — a plain `<img>`, matching `ProductThumb` in the products list.
 *
 * No `safe-image-src` guard here, and that is not an omission: the guard exists
 * because `next/image`'s loader THROWS for a host that is not in
 * `images.remotePatterns`, which takes the subtree down with it. This app never
 * uses `next/image` (it has no `removedPatterns`-style config at all), so a plain
 * `<img>` cannot throw — it just fails to load, which is the honest outcome for a
 * dead URL. The value cannot be a `javascript:` payload either: the backend
 * validates `logoUrl` with `safeUrlSchema()` before storing it.
 *
 * Every brand currently has artwork, so the dash is unused today rather than
 * typical. It stays because `logoUrl` is optional and a brand can be saved
 * without one.
 */
function LogoThumb({ brand }: { brand: Brand }) {
  if (!brand.logoUrl) {
    return <span className="text-xs text-[#97979d]">—</span>;
  }

  return (
    <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border border-[#e8e8e5] bg-white px-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={brand.logoUrl}
        alt={brand.logoAlt ?? brand.name}
        className="max-h-6 w-auto max-w-full object-contain"
        loading="lazy"
      />
    </div>
  );
}

/**
 * Order controls: the same ↑/↓ idiom the mega-menu editor uses (`moveItem`),
 * because the admin has no drag library and the brief rules one out. Disabled at
 * the ends rather than wrapping, so the order can never change by accident.
 *
 * `isBusy` is passed while the reorder request is in flight; the optimistic cache
 * update means the rows have already moved, so the buttons only need to stop
 * accepting a second click mid-flight.
 */
function OrderControls({
  brand,
  index,
  total,
  onMove,
  isBusy,
}: Pick<BrandRowProps, "brand" | "index" | "total" | "onMove" | "isBusy">) {
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="outline"
        size="sm"
        type="button"
        aria-label={`Move ${brand.name} up`}
        disabled={index === 0 || isBusy}
        onClick={() => onMove(brand.id, -1)}
      >
        <ArrowUp className="h-4 w-4" />
      </Button>
      <Button
        variant="outline"
        size="sm"
        type="button"
        aria-label={`Move ${brand.name} down`}
        disabled={index === total - 1 || isBusy}
        onClick={() => onMove(brand.id, 1)}
      >
        <ArrowDown className="h-4 w-4" />
      </Button>
      <span className="ml-1 w-6 text-center text-xs tabular-nums text-[#97979d]">{index + 1}</span>
    </div>
  );
}

/**
 * One boolean, as the repo does it: a raw `<input type="checkbox">`, the same
 * markup as `coupon-form.tsx` and `product-form.tsx`. There is no Switch
 * primitive in this app and the brief forbids adding one.
 *
 * `aria-label` carries the brand name because the column header only names the
 * field — a screen reader would otherwise hear "Marquee" 33 times with no idea
 * which row it belongs to.
 */
function ToggleCell({
  brand,
  field,
  label,
  onToggle,
}: {
  brand: Brand;
  field: BrandToggleField;
  label: string;
  onToggle: BrandRowProps["onToggle"];
}) {
  return (
    <input
      type="checkbox"
      className="h-4 w-4 accent-[#e5161d]"
      checked={brand[field]}
      onChange={(event) => onToggle(brand, field, event.target.checked)}
      aria-label={`${label} for ${brand.name}`}
    />
  );
}

/**
 * The row's bulk-selection tick. A separate control from `ToggleCell` above, and
 * not a reuse of it: that one edits the brand, this one only marks a row, and
 * conflating them would make "tick Marquee" and "select this row" the same click.
 *
 * The name is in the `aria-label` for the same reason as the toggles — the column
 * header says "select" once, and a screen reader needs to know which brand.
 */
function SelectCell({
  brand,
  isSelected,
  onSelectChange,
}: Pick<BrandRowProps, "brand" | "isSelected" | "onSelectChange">) {
  return (
    <input
      type="checkbox"
      className="h-4 w-4 shrink-0 accent-[#e5161d]"
      checked={isSelected}
      onChange={(event) => onSelectChange(brand.id, event.target.checked)}
      aria-label={`Select ${brand.name} for a bulk action`}
    />
  );
}

const TOGGLE_COLUMNS: { field: BrandToggleField; label: string }[] = [
  { field: "showInNavbar", label: "Navbar" },
  { field: "showInMarquee", label: "Marquee" },
  { field: "visible", label: "Visible" },
];

function RowActions({ brand, onDelete }: { brand: Brand; onDelete: BrandRowProps["onDelete"] }) {
  return (
    <div className="flex items-center justify-end gap-2">
      <Button variant="outline" size="sm" asChild>
        <Link href={`/brands/${brand.id}`}>
          <PencilLine className="h-4 w-4" />
          Edit
        </Link>
      </Button>
      <Button
        variant="outline"
        size="sm"
        type="button"
        onClick={() => onDelete(brand)}
        aria-label={`Delete ${brand.name}`}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function BrandRow(props: BrandRowProps) {
  const { brand, onToggle } = props;

  return (
    // `data-state` is what `ui/table.tsx` already styles for a selected row
    // (`data-[state=selected]:bg-[#fef3f3]`), so the highlight needs no new CSS.
    <TableRow data-state={props.isSelected ? "selected" : undefined}>
      <TableCell className="w-10">
        <SelectCell
          brand={brand}
          isSelected={props.isSelected}
          onSelectChange={props.onSelectChange}
        />
      </TableCell>
      <TableCell>
        <LogoThumb brand={brand} />
      </TableCell>
      <TableCell className="font-medium text-[#0b0b0c]">{brand.name}</TableCell>
      <TableCell className="text-xs text-[#55555b]">{brand.slug}</TableCell>
      <TableCell>
        <OrderControls {...props} />
      </TableCell>
      {TOGGLE_COLUMNS.map((column) => (
        <TableCell key={column.field}>
          <ToggleCell brand={brand} field={column.field} label={column.label} onToggle={onToggle} />
        </TableCell>
      ))}
      <TableCell className="text-right">
        <RowActions brand={brand} onDelete={props.onDelete} />
      </TableCell>
    </TableRow>
  );
}

/** The same row for the mobile list, where a 8-column table cannot fit. */
export function BrandMobileRow(props: BrandRowProps) {
  const { brand, index, total, onMove, onToggle, onDelete, isBusy } = props;

  return (
    <AdminMobileRow className="space-y-3">
      <div className="flex items-start gap-3">
        <SelectCell
          brand={brand}
          isSelected={props.isSelected}
          onSelectChange={props.onSelectChange}
        />
        <LogoThumb brand={brand} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-[#0b0b0c]">{brand.name}</div>
          <div className="mt-0.5 truncate text-xs text-[#55555b]">{brand.slug}</div>
        </div>
        <Link href={`/brands/${brand.id}`} className="text-sm font-medium text-[#b90f15]">
          Edit
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {TOGGLE_COLUMNS.map((column) => (
          <label
            key={column.field}
            className={cn("flex items-center gap-2 text-xs font-medium text-[#55555b]")}
          >
            <ToggleCell brand={brand} field={column.field} label={column.label} onToggle={onToggle} />
            {column.label}
          </label>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <OrderControls brand={brand} index={index} total={total} onMove={onMove} isBusy={isBusy} />
        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={() => onDelete(brand)}
          aria-label={`Delete ${brand.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </AdminMobileRow>
  );
}
