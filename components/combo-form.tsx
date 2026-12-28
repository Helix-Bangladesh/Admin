"use client";

import type { FormEvent, ReactNode, RefObject } from "react";
import type { ComboFormErrors, ComboFormValues } from "@/lib/types/combo";
import { MAX_PRODUCT_IMAGES } from "@/lib/product-media";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ProductImageManager,
  type ProductImageManagerHandle,
  type ProductImageManagerState,
} from "@/components/product-image-manager";

type ComboFormProps = {
  values: ComboFormValues;
  fieldErrors?: ComboFormErrors;
  onChange: <K extends keyof ComboFormValues>(
    field: K,
    value: ComboFormValues[K],
  ) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isSubmitting: boolean;
  isMediaProcessing: boolean;
  hasMediaErrors: boolean;
  submitLabel: string;
  error: string | null;
  success?: string | null;
  onCancel?: () => void;
  imageManagerRef: RefObject<ProductImageManagerHandle | null>;
  onImageStateChange: (state: ProductImageManagerState) => void;
};

const textareaClass =
  "min-h-[110px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#eadfc8] focus:ring-2 focus:ring-[#eadfc8]/25";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(31,27,23,0.04)]">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {title}
        </h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="text-xs text-red-600">{message}</p>;
}

function formatCountLabel(items: string): string {
  const count = items
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean).length;

  return `${count} item${count === 1 ? "" : "s"}`;
}

export function ComboForm({
  values,
  fieldErrors,
  onChange,
  onSubmit,
  isSubmitting,
  isMediaProcessing,
  hasMediaErrors,
  submitLabel,
  error,
  success,
  onCancel,
  imageManagerRef,
  onImageStateChange,
}: ComboFormProps) {
  const includedCount = formatCountLabel(values.includedItems);
  const imageCount = values.media.length;

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      {error ? (
        <div className="rounded-2xl border border-[#eadfc8] bg-[#f7f7f5] px-4 py-4 text-sm text-[#b76e00]">
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="rounded-2xl border border-[#cde9d9] bg-[#e6f4ec] px-4 py-4 text-sm text-[#178046]">
          {success}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
        <div className="grid gap-5">
          <Section
            title="Basic Information"
            description="Core content customers see first: title, description, badge, and bundle label."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium" htmlFor="combo-title">
                  Title
                </label>
                <Input
                  id="combo-title"
                  value={values.title}
                  onChange={(event) => onChange("title", event.target.value)}
                  placeholder="Combo title"
                  required
                  aria-invalid={Boolean(fieldErrors?.title)}
                />
                <FieldError message={fieldErrors?.title} />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium" htmlFor="combo-slug">
                  Slug
                </label>
                <Input
                  id="combo-slug"
                  value={values.slug}
                  placeholder="Auto-generated from title"
                  readOnly
                />
                <p className="text-xs text-muted-foreground">
                  Preserves the current combo URL convention.
                </p>
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium" htmlFor="combo-description">
                  Description
                </label>
                <textarea
                  id="combo-description"
                  className={textareaClass}
                  value={values.description}
                  onChange={(event) => onChange("description", event.target.value)}
                  placeholder="Bundle description"
                  rows={5}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-badge">
                  Badge
                </label>
                <Input
                  id="combo-badge"
                  value={values.badge}
                  onChange={(event) => onChange("badge", event.target.value)}
                  placeholder="e.g. TRAVEL KIT"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-routine-tag">
                  Bundle label
                </label>
                <Input
                  id="combo-routine-tag"
                  value={values.routineTag}
                  onChange={(event) => onChange("routineTag", event.target.value)}
                  placeholder="e.g. For travel"
                />
              </div>
            </div>
          </Section>

          <Section
            title="Pricing"
            description="Price, compare-at price, and the calculated savings shown to customers."
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-price">
                  Price
                </label>
                <Input
                  id="combo-price"
                  type="number"
                  min="0"
                  step="1"
                  value={values.price}
                  onChange={(event) => onChange("price", event.target.value)}
                  placeholder="0"
                  required
                  aria-invalid={Boolean(fieldErrors?.price)}
                />
                <FieldError message={fieldErrors?.price} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-compare">
                  Compare-at price
                </label>
                <Input
                  id="combo-compare"
                  type="number"
                  min="0"
                  step="1"
                  value={values.compareAtPrice}
                  onChange={(event) => onChange("compareAtPrice", event.target.value)}
                  placeholder="Optional original price"
                  aria-invalid={Boolean(fieldErrors?.compareAtPrice)}
                />
                <FieldError message={fieldErrors?.compareAtPrice} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-savings">
                  Savings
                </label>
                <Input
                  id="combo-savings"
                  type="number"
                  value={values.savings}
                  readOnly
                  tabIndex={-1}
                  aria-readonly="true"
                  className="bg-muted/40"
                />
                <p className="text-xs text-muted-foreground">
                  Derived from compare-at price and current price.
                </p>
              </div>
            </div>
          </Section>

          <Section
            title="Included Items"
            description="Keep these as simple labels. The current customer UI renders them as strings, not product links."
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label className="text-sm font-medium" htmlFor="combo-included-items">
                  Items
                </label>
                <span className="text-xs text-muted-foreground">{includedCount}</span>
              </div>
              <textarea
                id="combo-included-items"
                className={textareaClass}
                value={values.includedItems}
                onChange={(event) => onChange("includedItems", event.target.value)}
                placeholder="One item per line, or comma-separated"
                rows={5}
              />
            </div>
          </Section>

          <Section
            title="Inventory & Display"
            description="Operational stock plus the labels the customer UI uses for bundle size and filters."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-stock">
                  Stock
                </label>
                <Input
                  id="combo-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={values.stock}
                  onChange={(event) => onChange("stock", event.target.value)}
                  placeholder="0"
                  required
                  aria-invalid={Boolean(fieldErrors?.stock)}
                />
                <FieldError message={fieldErrors?.stock} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-size">
                  Bundle size
                </label>
                <Input
                  id="combo-size"
                  value={values.size}
                  onChange={(event) => onChange("size", event.target.value)}
                  placeholder="e.g. 5-piece set"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-volume">
                  Volume label
                </label>
                <Input
                  id="combo-volume"
                  value={values.volume}
                  onChange={(event) => onChange("volume", event.target.value)}
                  placeholder="Optional alternate label"
                />
                <p className="text-xs text-muted-foreground">
                  The customer UI will use whichever of size or volume is available first.
                </p>
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium">Merchandising flags</label>
                <div className="grid gap-2">
                  <label className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-3 text-sm">
                    <input
                      type="checkbox"
                      checked={values.isBestSeller}
                      onChange={(event) => onChange("isBestSeller", event.target.checked)}
                    />
                    Best seller
                  </label>
                  <label className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-3 text-sm">
                    <input
                      type="checkbox"
                      checked={values.isNewArrival}
                      onChange={(event) => onChange("isNewArrival", event.target.checked)}
                    />
                    New arrival
                  </label>
                </div>
              </div>
            </div>
          </Section>


          <Section
            title="Media"
            description="Use the shared ImageKit manager. The first image is the main customer-facing image."
          >
            <div className="grid gap-4">
              <ProductImageManager
                ref={imageManagerRef}
                value={values.media}
                onChange={(next) => onChange("media", next)}
                onStateChange={onImageStateChange}
                maxImages={MAX_PRODUCT_IMAGES}
                assetType="combo"
              />
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="combo-hover-image">
                  Hover image
                </label>
                <Input
                  id="combo-hover-image"
                  value={values.hoverImage}
                  onChange={(event) => onChange("hoverImage", event.target.value)}
                  placeholder="Optional legacy hover image URL"
                />
                <p className="text-xs text-muted-foreground">
                  Kept only for legacy compatibility. The customer combo UI does not use it.
                </p>
              </div>

              {isMediaProcessing ? (
                <div className="rounded-2xl border border-[#eadfc8] bg-[#f7f7f5] px-4 py-3 text-sm text-[#b76e00]">
                  Image uploads are still in progress. You can keep editing the rest of the form.
                </div>
              ) : null}
              {hasMediaErrors ? (
                <div className="rounded-2xl border border-[#eadfc8] bg-[#f7f7f5] px-4 py-3 text-sm text-[#b76e00]">
                  Resolve the failed image uploads before saving the combo.
                </div>
              ) : null}
              <FieldError message={fieldErrors?.media} />
            </div>
          </Section>
        </div>

        <div className="grid gap-5">
          <Section
            title="Summary"
            description="A compact operational snapshot before saving."
          >
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Images</dt>
                <dd className="font-medium text-foreground">{imageCount}/{MAX_PRODUCT_IMAGES}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Included items</dt>
                <dd className="font-medium text-foreground">{includedCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Stock</dt>
                <dd className="font-medium text-foreground">{values.stock || "0"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Savings</dt>
                <dd className="font-medium text-foreground">{values.savings || "0"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Brand</dt>
                <dd className="font-medium text-foreground">Helix Bundle</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Category</dt>
                <dd className="font-medium text-foreground">combo</dd>
              </div>
            </dl>
          </Section>

          <div className="rounded-2xl border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
            <p>
              Save is disabled while media is processing or if any upload failed.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-background px-4 py-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-foreground/40" />
              The customer combo card reads title, badge, savings, included items, stock, size, and media order.
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Images are optimized in the browser, uploaded through the backend media endpoint, and saved as structured media records.
        </p>
        <div className="flex items-center gap-2">
          {onCancel ? (
            <Button variant="outline" type="button" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" disabled={isSubmitting || isMediaProcessing || hasMediaErrors}>
            {isSubmitting ? "Saving..." : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
