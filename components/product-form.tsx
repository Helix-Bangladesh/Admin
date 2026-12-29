"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode, RefObject } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ChevronDown, ChevronUp, Loader2, Plus, Search, Trash2 } from "lucide-react";
import type { Product, ProductFormValues } from "@/lib/types/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ProductImageManager,
  type ProductImageManagerHandle,
  type ProductImageManagerState,
} from "@/components/product-image-manager";
import { ImageUploadField } from "@/components/image-upload-field";
import { MAX_PRODUCT_IMAGES } from "@/lib/product-media";
import {
  DESCRIPTION_MAX_CHARS,
  HOW_TO_USE_MAX_CHARS,
  MAX_KEY_INGREDIENTS,
  MAX_PRODUCT_HIGHLIGHTS,
  PRODUCT_TITLE_MAX_CHARS,
  SPECIFICATIONS_MAX_CHARS,
  SHORT_NAME_MAX_CHARS,
  isCounterNearLimit,
} from "@/lib/product-form";
import { cn } from "@/lib/utils";
import { useProducts } from "@/hooks/use-products";
import { useProductDuplicates } from "@/hooks/use-product-duplicates";
import { DuplicateProductsDialog } from "@/components/duplicate-products-dialog";

type ProductFormProps = {
  values: ProductFormValues;
  onChange: <K extends keyof ProductFormValues>(
    field: K,
    value: ProductFormValues[K],
  ) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  isSaving: boolean;
  isMediaProcessing: boolean;
  hasMediaErrors: boolean;
  submitLabel: string;
  error: string | null;
  success?: string | null;
  onCancel?: () => void;
  imageManagerRef: RefObject<ProductImageManagerHandle | null>;
  onImageStateChange: (state: ProductImageManagerState) => void;
  currentProductId?: string | null;
};

const fieldClass =
  "admin-field flex h-11 w-full px-3.5 py-2 text-sm sm:h-10";

const textareaClass =
  "admin-field min-h-[110px] w-full px-3.5 py-2 text-sm";

/** Category slugs the storefront menu and shop filters use. */
const PRODUCT_CATEGORIES = [
  "power-banks",
  "chargers",
  "cables",
  "wireless-chargers",
  "car-chargers",
  "accessories",
];

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="admin-glass rounded-[26px] p-5">
      <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/**
 * A field label, with the required marker in the one colour the app uses for it.
 *
 * Every field the API requires says so on its own label. The browser's `required`
 * attribute only speaks once a save is attempted; a marker on the label says it before
 * anything is typed, which is the difference between a form that looks completable and
 * one that surprises you.
 */
function FieldLabel({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="text-sm font-medium">
      {children}
      {required ? <span className="text-accent-dark"> *</span> : null}
    </label>
  );
}

/**
 * The live "0/1000" line under a long-text field.
 *
 * It turns red at 90% of its limit rather than at the limit itself, so there is a margin to
 * notice before the value is refused: the red is a warning, and the schema is what actually
 * refuses it. A counter that only reacted past the limit would be reporting a problem you
 * already have.
 *
 * Every field in this form counts characters, spaces included — these measure stored text
 * rather than rendered width, so a space costs exactly what a letter costs.
 */
function FieldCounter({ count, limit }: { count: number; limit: number }) {
  return (
    <p
      className={cn(
        "text-xs tabular-nums",
        isCounterNearLimit(count, limit)
          ? "font-medium text-accent-dark"
          : "text-muted-foreground",
      )}
    >
      {count}/{limit}
    </p>
  );
}

/**
 * The label-row variant of the same counter, for the two single-line name fields.
 *
 * Same colour rule as `FieldCounter`, on one line with the label instead of below the
 * input — putting it underneath would add a line to each block and double the gap
 * between those two fields compared with every other pair in the section.
 */
function LabelCounter({ count, limit }: { count: number; limit: number }) {
  return (
    <span
      className={cn(
        "shrink-0 text-xs tabular-nums",
        isCounterNearLimit(count, limit)
          ? "font-medium text-accent-dark"
          : "text-ink-soft",
      )}
    >
      {count}/{limit}
    </span>
  );
}

function getProductTitle(product: Product) {
  return product.title ?? product.name ?? "Untitled product";
}

function getProductThumbnail(product: Product) {
  return product.images?.[0] ?? product.media?.[0]?.url ?? "";
}

function ProductThumb({ title, src }: { title: string; src?: string }) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-soft">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={title} className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="px-1 text-center text-[10px] text-muted-foreground">No image</span>
      )}
    </div>
  );
}

function CrossSellRecommendationsSection({
  values,
  onChange,
  currentProductId,
}: {
  values: ProductFormValues;
  onChange: ProductFormProps["onChange"];
  currentProductId: string;
}) {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [priority, setPriority] = useState("0");
  const [enabled, setEnabled] = useState(true);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const productsQuery = useProducts({
    search: debouncedSearch || undefined,
    page: 1,
    limit: 10,
  });

  const selectedProduct = productsQuery.data?.products.find((product) => product.id === selectedProductId);
  const recommendations = useMemo(
    () =>
      [...(values.crossSellRecommendations ?? [])].sort((a, b) => {
        if (b.priority !== a.priority) return b.priority - a.priority;
        return a.productId.localeCompare(b.productId);
      }),
    [values.crossSellRecommendations],
  );

  const recommendedIds = useMemo(
    () => new Set(recommendations.map((recommendation) => recommendation.productId)),
    [recommendations],
  );

  function addRecommendation() {
    setValidationMessage(null);

    if (!selectedProductId || !selectedProduct) {
      setValidationMessage("Select a recommended product first.");
      return;
    }

    if (selectedProductId === currentProductId) {
      setValidationMessage("A product cannot recommend itself.");
      return;
    }

    if (recommendedIds.has(selectedProductId)) {
      setValidationMessage("This product is already recommended.");
      return;
    }

    const parsedPriority = Number(priority);
    if (!Number.isFinite(parsedPriority) || parsedPriority < 0) {
      setValidationMessage("Priority must be a valid non-negative number.");
      return;
    }

    onChange("crossSellRecommendations", [
      ...(values.crossSellRecommendations ?? []),
      {
        productId: selectedProduct.id,
        title: getProductTitle(selectedProduct),
        thumbnail: getProductThumbnail(selectedProduct),
        priority: parsedPriority,
        enabled,
      },
    ]);
    setSelectedProductId("");
    setPriority("0");
    setEnabled(true);
    setSearchInput("");
  }

  function removeRecommendation(productId: string) {
    onChange(
      "crossSellRecommendations",
      (values.crossSellRecommendations ?? []).filter((recommendation) => recommendation.productId !== productId),
    );
  }

  return (
    <Section title="Cross-sell Recommendations">
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_120px_140px_auto] lg:items-end">
          <div className="space-y-2">
            <label className="text-sm font-medium">Recommended Product</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                  setValidationMessage(null);
                }}
                placeholder="Search products..."
                className="pl-9"
              />
            </div>
            <select
              className={fieldClass}
              value={selectedProductId}
              onChange={(event) => {
                setSelectedProductId(event.target.value);
                setValidationMessage(null);
              }}
            >
              <option value="">Select a product</option>
              {(productsQuery.data?.products ?? [])
                .filter((product) => product.id !== currentProductId && !recommendedIds.has(product.id))
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {getProductTitle(product)}
                  </option>
                ))}
            </select>
            {productsQuery.isFetching ? (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                Searching products...
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Priority</label>
            <Input
              type="number"
              min="0"
              step="1"
              value={priority}
              onChange={(event) => {
                setPriority(event.target.value);
                setValidationMessage(null);
              }}
            />
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-3 text-sm">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            Enabled
          </label>

          <Button type="button" onClick={addRecommendation}>
            Add Recommendation
          </Button>
        </div>

        {validationMessage ? (
          <div className="rounded-2xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">
            {validationMessage}
          </div>
        ) : null}

        {productsQuery.isError ? (
          <div className="rounded-2xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">
            Unable to load product options.
          </div>
        ) : null}

        {recommendations.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface-soft">
            <div className="hidden grid-cols-[minmax(0,1fr)_100px_120px_80px] border-b border-border px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground md:grid">
              <span>Recommended Product</span>
              <span>Priority</span>
              <span>Status</span>
              <span>Action</span>
            </div>
            <div className="divide-y divide-border">
              {recommendations.map((recommendation) => {
                const title = recommendation.title ?? recommendation.productId;
                return (
                  <div
                    key={recommendation.productId}
                    className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_100px_120px_80px] md:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ProductThumb title={title} src={recommendation.thumbnail} />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-foreground">{title}</div>
                        <div className="truncate text-xs text-muted-foreground">{recommendation.productId}</div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground md:hidden">Priority</label>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={recommendation.priority}
                        onChange={(event) => {
                          const nextPriority = Number(event.target.value);
                          onChange(
                            "crossSellRecommendations",
                            (values.crossSellRecommendations ?? []).map((row) =>
                              row.productId === recommendation.productId
                                ? { ...row, priority: nextPriority }
                                : row,
                            ),
                          );
                        }}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={recommendation.enabled}
                        onChange={(event) =>
                          onChange(
                            "crossSellRecommendations",
                            (values.crossSellRecommendations ?? []).map((row) =>
                              row.productId === recommendation.productId
                                ? { ...row, enabled: event.target.checked }
                                : row,
                            ),
                          )
                        }
                      />
                      {recommendation.enabled ? "Enabled" : "Disabled"}
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeRecommendation(recommendation.productId)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line bg-surface-soft px-4 py-5 text-sm text-muted-foreground">
            No cross-sell recommendations added yet.
          </div>
        )}
      </div>
    </Section>
  );
}

export function ProductForm({
  values,
  onChange,
  onSubmit,
  isSaving,
  isMediaProcessing,
  hasMediaErrors,
  submitLabel,
  error,
  success,
  onCancel,
  imageManagerRef,
  onImageStateChange,
  currentProductId,
}: ProductFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement | null>(null);
  const [duplicateDismissed, setDuplicateDismissed] = useState(false);
  const [duplicateConfirmOpen, setDuplicateConfirmOpen] = useState(false);
  const [highlightUploads, setHighlightUploads] = useState(0);

  const duplicatesQuery = useProductDuplicates(values.title, currentProductId);
  const duplicateMatches = duplicatesQuery.data?.matches ?? [];
  const hasActiveWarning = duplicateMatches.length > 0 && !duplicateDismissed;

  function dismissDuplicateWarning() {
    setDuplicateDismissed(true);
    setDuplicateConfirmOpen(false);
  }

  function cancelAndReviewDuplicates() {
    setDuplicateConfirmOpen(false);
    router.push("/products");
  }

  // "Continue Anyway" from the submit gate: remember the choice, then re-dispatch
  // the submit with a fresh event so the parent's onSubmit runs unchanged.
  function continueAnywayFromDialog() {
    dismissDuplicateWarning();
    formRef.current?.requestSubmit();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (hasActiveWarning) {
      event.preventDefault();
      setDuplicateConfirmOpen(true);
      return;
    }

    onSubmit(event);
  }

  function moveKeyIngredient(index: number, offset: number) {
    const rows = values.keyIngredients ?? [];
    const target = index + offset;
    if (target < 0 || target >= rows.length) return;

    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange("keyIngredients", next);
  }

  function moveHighlight(index: number, offset: number) {
    const rows = values.highlights ?? [];
    const target = index + offset;
    if (target < 0 || target >= rows.length) return;

    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange("highlights", next);
  }

  function updateHighlight(index: number, patch: Partial<ProductFormValues["highlights"][number]>) {
    const next = [...(values.highlights ?? [])];
    next[index] = { ...next[index], ...patch };
    onChange("highlights", next);
  }

  const variants = values.variants ?? [];
  const hasVariants = variants.length > 0;

  function syncVariantDerived(next: ProductFormValues["variants"]) {
    if (next.length === 0) return;
    const first = next[0];
    const selling = Number(first.price);
    const originalText = first.compareAtPrice.trim();
    const original = originalText ? Number(originalText) : undefined;
    const validOriginal = original !== undefined && Number.isFinite(original) && original > selling;
    onChange("price", validOriginal ? String(original) : Number.isFinite(selling) ? String(selling) : values.price);
    onChange("salePrice", validOriginal ? String(selling) : "");
    onChange(
      "stock",
      String(next.reduce((sum, row) => sum + (Number.isFinite(Number(row.stock)) ? Number(row.stock) : 0), 0)),
    );
  }

  function updateVariant(index: number, patch: Partial<ProductFormValues["variants"][number]>) {
    const next = variants.map((row, rowIndex) => {
      if (rowIndex !== index) return row;
      const updated = { ...row, ...patch };
      if ("image" in patch) {
        const image = (patch.image ?? "").trim();
        updated.images = image
          ? [image, ...(row.images ?? []).filter((entry) => entry !== row.image && entry !== image)]
          : [];
      }
      return updated;
    });
    onChange("variants", next);
    syncVariantDerived(next);
  }

  function addVariant() {
    const next: ProductFormValues["variants"] = [
      ...variants,
      {
        label: "",
        sku: "",
        price: values.salePrice.trim() || values.price.trim(),
        compareAtPrice: "",
        stock: "0",
        image: "",
        images: [],
      },
    ];
    onChange("variants", next);
    syncVariantDerived(next);
  }

  function removeVariant(index: number) {
    const next = variants.filter((_, rowIndex) => rowIndex !== index);
    onChange("variants", next);
    syncVariantDerived(next);
  }

  return (
    <>
      <form ref={formRef} className="space-y-5" onSubmit={handleSubmit}>
      {error ? (
        <div className="whitespace-pre-line rounded-2xl border border-warning-border bg-surface-soft px-4 py-4 text-sm text-warning">
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="rounded-2xl border border-success-border bg-success-soft px-4 py-4 text-sm text-success">
          {success}
        </div>
      ) : null}

      <div className="grid gap-5">
        <Section title="Basic Information">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              {/*
                Both counters sit on the label row rather than under the input. A
                counter below the input adds a whole text line to that block, which
                made the gap between these two fields twice the gap between every
                other pair in the section.
              */}
              <div className="flex items-baseline justify-between gap-3">
                <FieldLabel required>Product Title (Full Name)</FieldLabel>
                <LabelCounter count={values.title.length} limit={PRODUCT_TITLE_MAX_CHARS} />
              </div>
              <Input
                value={values.title}
                onChange={(event) => onChange("title", event.target.value)}
                maxLength={PRODUCT_TITLE_MAX_CHARS}
                placeholder="e.g. 10000mAh 22.5W Power Bank"
                required
              />
              {hasActiveWarning ? (
                <div className="rounded-2xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">
                  <p className="flex items-start gap-2 font-semibold">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    A similar product already exists. Please check before adding.
                  </p>
                  <ul className="mt-2 space-y-1">
                    {duplicateMatches.slice(0, 3).map((match) => (
                      <li key={match.id} className="flex items-center gap-2 text-xs">
                        <span className="min-w-0 flex-1 truncate">{match.title}</span>
                        <span className="shrink-0 text-ink-faint">
                          {[match.brand, match.volume].filter(Boolean).join(" · ")}
                        </span>
                        <Link
                          href={`/products/${match.id}`}
                          className="shrink-0 font-semibold underline-offset-2 hover:underline"
                        >
                          Review
                        </Link>
                      </li>
                    ))}
                    {duplicateMatches.length > 3 ? (
                      <li className="text-xs text-ink-faint">
                        +{duplicateMatches.length - 3} more
                      </li>
                    ) : null}
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={cancelAndReviewDuplicates}>
                      Cancel &amp; Review
                    </Button>
                    <Button type="button" size="sm" onClick={dismissDuplicateWarning}>
                      Continue Anyway
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="space-y-2 md:col-span-2">
              <div className="flex items-baseline justify-between gap-3">
                <FieldLabel>Short Name (Card Display Name)</FieldLabel>
                <LabelCounter count={values.shortName.length} limit={SHORT_NAME_MAX_CHARS} />
              </div>
              <Input
                value={values.shortName}
                onChange={(event) => onChange("shortName", event.target.value)}
                maxLength={SHORT_NAME_MAX_CHARS}
                placeholder="e.g. 10000mAh Power Bank"
              />
              <p className="text-xs leading-5 text-ink-soft">
                Optional. If left blank, the full Product Title will be used. Used for
                cards, grids, and search results. Spaces count towards the 60-character
                limit.
              </p>
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium">Slug</label>
              <Input
                value={values.slug}
                placeholder="Auto-filled from title"
                readOnly
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <FieldLabel required>Category</FieldLabel>
              <Input
                value={values.category}
                onChange={(event) => onChange("category", event.target.value)}
                placeholder="Choose or type a category"
                list="toocki-categories"
                required
              />
              <datalist id="toocki-categories">
                {PRODUCT_CATEGORIES.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2 md:col-span-2">
              <FieldLabel required>Description</FieldLabel>
              <textarea
                className={textareaClass}
                value={values.description}
                onChange={(event) => onChange("description", event.target.value)}
                placeholder="Product description"
                rows={5}
                maxLength={DESCRIPTION_MAX_CHARS}
              />
              <FieldCounter count={values.description.length} limit={DESCRIPTION_MAX_CHARS} />
            </div>
          </div>
        </Section>

        <Section title="Pricing">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <FieldLabel required>Price</FieldLabel>
              <Input
                type="number"
                min="0"
                step="1"
                value={values.price}
                onChange={(event) => onChange("price", event.target.value)}
                placeholder="0"
                readOnly={hasVariants}
                required={!hasVariants}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">
                Sale Price
                <span className="ml-2 text-xs font-normal text-ink-faint">Optional</span>
              </label>
              <Input
                type="number"
                min="0"
                step="1"
                value={values.salePrice}
                onChange={(event) => onChange("salePrice", event.target.value)}
                placeholder="Optional sale price"
                readOnly={hasVariants}
              />
            </div>
          </div>
          {hasVariants ? (
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Calculated from the first colour variant. Edit selling price, original price and stock in Colour Variants below.
            </p>
          ) : null}
        </Section>

        <Section title="Colour Variants">
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="max-w-2xl text-xs leading-5 text-muted-foreground">
                Optional. One row per colour; customers choose it on the product page and each colour can have its own selling price, original price, stock and image. Original price is the crossed-out price and must be higher than selling price.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={addVariant}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Add colour
              </Button>
            </div>
            {variants.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-4 text-sm text-muted-foreground">
                No variants. The product uses the single Price, Sale Price and Stock fields above.
              </p>
            ) : (
              <div className="space-y-3">
                {variants.map((row, index) => (
                  <div key={`variant-${index}`} className="rounded-2xl border border-line bg-surface-soft p-3">
                    <div className="grid gap-3 md:grid-cols-12 md:items-end">
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-medium text-muted-foreground">Colour name</label>
                        <Input
                          value={row.label}
                          onChange={(event) => updateVariant(index, { label: event.target.value })}
                          placeholder="Black"
                          maxLength={80}
                        />
                      </div>
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-medium text-muted-foreground">SKU</label>
                        <Input
                          value={row.sku}
                          onChange={(event) => updateVariant(index, { sku: event.target.value })}
                          placeholder="Optional"
                          maxLength={80}
                        />
                      </div>
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-medium text-muted-foreground">Selling price *</label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={row.price}
                          onChange={(event) => updateVariant(index, { price: event.target.value })}
                          placeholder="2390"
                        />
                      </div>
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-medium text-muted-foreground">Original price</label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={row.compareAtPrice}
                          onChange={(event) => updateVariant(index, { compareAtPrice: event.target.value })}
                          placeholder="2790"
                        />
                      </div>
                      <div className="space-y-1.5 md:col-span-1">
                        <label className="text-xs font-medium text-muted-foreground">Stock *</label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={row.stock}
                          onChange={(event) => updateVariant(index, { stock: event.target.value })}
                          placeholder="50"
                        />
                      </div>
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-medium text-muted-foreground">Colour image URL</label>
                        <Input
                          value={row.image}
                          onChange={(event) => updateVariant(index, { image: event.target.value })}
                          placeholder="/products/...webp"
                        />
                      </div>
                      <div className="md:col-span-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeVariant(index)}
                          aria-label={`Remove ${row.label || `colour ${index + 1}`}`}
                          className="h-9 w-9 px-0 text-muted-foreground hover:text-accent"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Section>

        <Section title="Product Information">
          <div className="grid gap-5">
            <div className="space-y-2">
              <FieldLabel>Specifications</FieldLabel>
              <textarea
                className={textareaClass}
                value={values.specifications}
                onChange={(event) => onChange("specifications", event.target.value)}
                placeholder={"One per line, for example:\nCapacity: 10000mAh\nOutput: 22.5W\nCharging port: Type-C"}
                rows={6}
                maxLength={SPECIFICATIONS_MAX_CHARS}
              />
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs leading-5 text-muted-foreground">
                  Optional. Shown under &quot;Product Specifications&quot; on the product page.
                </p>
                <FieldCounter count={values.specifications.length} limit={SPECIFICATIONS_MAX_CHARS} />
              </div>
            </div>

            <div className="space-y-2">
              <FieldLabel>User Manual</FieldLabel>
              {/*
                Deliberately shorter than the other prose fields: usage instructions are a few
                lines, and the shared `textareaClass` sets a 110px floor that made this box as
                tall as the description. The `min-h` override below is what actually shortens
                it — changing `rows` alone cannot, because the floor wins.
              */}
              <textarea
                className={cn(textareaClass, "min-h-[76px]")}
                value={values.howToUse}
                onChange={(event) => onChange("howToUse", event.target.value)}
                placeholder="How to use the product, one step per line"
                rows={3}
                maxLength={HOW_TO_USE_MAX_CHARS}
              />
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs leading-5 text-muted-foreground">
                  Shown under &quot;Download user manual&quot; on the product page.
                </p>
                <FieldCounter count={values.howToUse.length} limit={HOW_TO_USE_MAX_CHARS} />
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <FieldLabel>Quick Product Highlights</FieldLabel>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Full-width artwork shown under &quot;Quick Product Highlights&quot; on the product page.
                    Upload one complete image for mobile and one for laptop/desktop. Up to {MAX_PRODUCT_HIGHLIGHTS}.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {(values.highlights ?? []).length}/{MAX_PRODUCT_HIGHLIGHTS}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={(values.highlights ?? []).length >= MAX_PRODUCT_HIGHLIGHTS}
                    onClick={() =>
                      onChange("highlights", [
                        ...(values.highlights ?? []),
                        { mobileImage: "", desktopImage: "" },
                      ])
                    }
                  >
                    + Add Highlight
                  </Button>
                </div>
              </div>

              {(values.highlights ?? []).length > 0 ? (
                <div className="space-y-3">
                  {values.highlights.map((highlight, index) => (
                    <div key={index} className="rounded-xl border border-line bg-surface-soft p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Highlight {index + 1}
                        </p>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 px-0 sm:h-8"
                            onClick={() => moveHighlight(index, -1)}
                            disabled={index === 0}
                            aria-label={`Move highlight ${index + 1} up`}
                            title="Move up"
                          >
                            <ChevronUp className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 px-0 sm:h-8"
                            onClick={() => moveHighlight(index, 1)}
                            disabled={index === (values.highlights ?? []).length - 1}
                            aria-label={`Move highlight ${index + 1} down`}
                            title="Move down"
                          >
                            <ChevronDown className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 shrink-0 px-0 text-accent-dark sm:h-8"
                            onClick={() =>
                              onChange(
                                "highlights",
                                (values.highlights ?? []).filter((_, currentIndex) => currentIndex !== index),
                              )
                            }
                            aria-label={`Remove highlight ${index + 1}`}
                            title="Remove"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </Button>
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <FieldLabel required>Mobile Image</FieldLabel>
                          <ImageUploadField
                            value={highlight.mobileImage}
                            onChange={(url) => updateHighlight(index, { mobileImage: url })}
                            assetType="product"
                            uploadLabel="Upload mobile image"
                            replaceLabel="Replace mobile image"
                            previewClassName="aspect-[4/5] w-full max-w-[220px]"
                            previewImageClassName="object-cover"
                            onUploadingChange={(uploading) =>
                              setHighlightUploads((count) =>
                                Math.max(0, count + (uploading ? 1 : -1)),
                              )
                            }
                            helpText="Shown on phones — upload the mobile crop/artwork."
                          />
                        </div>
                        <div className="space-y-2">
                          <FieldLabel required>Laptop / Desktop Image</FieldLabel>
                          <ImageUploadField
                            value={highlight.desktopImage}
                            onChange={(url) => updateHighlight(index, { desktopImage: url })}
                            assetType="product"
                            uploadLabel="Upload laptop image"
                            replaceLabel="Replace laptop image"
                            previewClassName="aspect-[16/10] w-full max-w-[320px]"
                            previewImageClassName="object-cover"
                            onUploadingChange={(uploading) =>
                              setHighlightUploads((count) =>
                                Math.max(0, count + (uploading ? 1 : -1)),
                              )
                            }
                            helpText="Shown on laptop/desktop — upload the wide artwork."
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-line bg-surface-soft px-3 py-3 text-sm text-muted-foreground">
                  No quick highlights added yet.
                </div>
              )}

              {highlightUploads > 0 ? (
                <div className="rounded-2xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">
                  Highlight image uploads are still in progress.
                </div>
              ) : null}
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <FieldLabel required>Key Features</FieldLabel>
                  <p className="text-xs text-muted-foreground">
                    Order matches the display order on the product page · up to{" "}
                    {MAX_KEY_INGREDIENTS}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {/*
                    A plain count, not `FieldCounter`: 5 is the permitted maximum, so
                    turning red at the limit would flag a valid state as a problem.
                  */}
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {(values.keyIngredients ?? []).length}/{MAX_KEY_INGREDIENTS}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={(values.keyIngredients ?? []).length >= MAX_KEY_INGREDIENTS}
                    onClick={() =>
                      onChange("keyIngredients", [
                        ...(values.keyIngredients ?? []),
                        { name: "" },
                      ])
                    }
                  >
                    + Add Feature
                  </Button>
                </div>
              </div>

              {(values.keyIngredients ?? []).length > 0 ? (
                <div className="space-y-2">
                  {values.keyIngredients.map((ingredient, index) => (
                    <div
                      key={`${index}-${ingredient.name || "feature"}`}
                      className="flex items-center gap-1.5 rounded-xl border border-line bg-surface-soft px-2 py-1.5"
                    >
                      {/* Order controls first, so the row reads left-to-right: move, type, remove. */}
                      <div className="flex shrink-0 items-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 px-0 sm:h-8"
                          onClick={() => moveKeyIngredient(index, -1)}
                          disabled={index === 0}
                          aria-label={`Move ${ingredient.name || "feature"} up`}
                          title="Move up"
                        >
                          <ChevronUp className="h-4 w-4" aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 px-0 sm:h-8"
                          onClick={() => moveKeyIngredient(index, 1)}
                          disabled={index === (values.keyIngredients ?? []).length - 1}
                          aria-label={`Move ${ingredient.name || "feature"} down`}
                          title="Move down"
                        >
                          <ChevronDown className="h-4 w-4" aria-hidden />
                        </Button>
                      </div>
                      <Input
                        className="h-9"
                        value={ingredient.name}
                        onChange={(event) => {
                          const next = [...values.keyIngredients];
                          next[index] = { ...next[index], name: event.target.value };
                          onChange("keyIngredients", next);
                        }}
                        placeholder={`Feature ${index + 1}, e.g. 22.5W fast charging`}
                        aria-label={`Key feature ${index + 1}`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 shrink-0 px-0 sm:h-8"
                        onClick={() => {
                          const next = values.keyIngredients.filter((_, currentIndex) => currentIndex !== index);
                          onChange("keyIngredients", next);
                        }}
                        aria-label={`Remove ${ingredient.name || `feature ${index + 1}`}`}
                        title="Remove"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-line bg-surface-soft px-3 py-3 text-sm text-muted-foreground">
                  No key features added yet. At least one is required.
                </div>
              )}
            </div>
          </div>
        </Section>

        <Section title="Inventory">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium">Availability</label>
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-3 text-sm">
                  <input
                    type="radio"
                    checked={values.availabilityMode === "in_stock"}
                    onChange={() => onChange("availabilityMode", "in_stock")}
                  />
                  In Stock
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-3 text-sm">
                  <input
                    type="radio"
                    checked={values.availabilityMode === "pre_order"}
                    onChange={() => onChange("availabilityMode", "pre_order")}
                  />
                  Pre-order
                </label>
              </div>
            </div>
            {/*
              The three inventory fields share one row. They were a two-column grid, so
              Volume wrapped onto a line of its own and left two thirds of that line
              empty — Stock and Volume are two short numbers either side of one optional
              override, and nothing is gained by stacking them.
            */}
            <div className="grid gap-4 md:col-span-2 md:grid-cols-3">
              <div className="space-y-2">
                <FieldLabel required>Stock</FieldLabel>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={values.stock}
                  onChange={(event) => onChange("stock", event.target.value)}
                  placeholder="0"
                  readOnly={hasVariants}
                  required={!hasVariants}
                />
                {hasVariants ? (
                  <p className="text-xs leading-5 text-muted-foreground">Sum of colour-variant stock.</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Low Stock Threshold</label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={values.lowStockThreshold}
                  onChange={(event) => onChange("lowStockThreshold", event.target.value)}
                  placeholder="Use global threshold"
                />
                <p className="text-xs leading-5 text-muted-foreground">
                  Leave empty to use the global threshold.
                </p>
              </div>
              <div className="space-y-2">
                <FieldLabel>Capacity / Size</FieldLabel>
                <Input
                  value={values.volume}
                  onChange={(event) => onChange("volume", event.target.value)}
                  placeholder="e.g. 10000mAh, 1m or 22.5W"
                  maxLength={100}
                />
                <p className="text-xs leading-5 text-muted-foreground">
                  Optional. Shown on the product card exactly as typed.
                </p>
              </div>
            </div>
            {values.availabilityMode === "pre_order" ? (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Expected Arrival Date</label>
                  <Input
                    type="date"
                    value={values.preOrderExpectedArrivalDate}
                    onChange={(event) => onChange("preOrderExpectedArrivalDate", event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Pre-order Quantity Limit</label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={values.preOrderQuantityLimit}
                    onChange={(event) => onChange("preOrderQuantityLimit", event.target.value)}
                    placeholder="20"
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-sm font-medium">Customer Message</label>
                  <textarea
                    className={textareaClass}
                    value={values.preOrderCustomerMessage}
                    onChange={(event) => onChange("preOrderCustomerMessage", event.target.value)}
                    placeholder="Expected to arrive by late September."
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Pre-order Status</label>
                  <select
                    className={fieldClass}
                    value={values.preOrderStatus}
                    onChange={(event) => onChange("preOrderStatus", event.target.value as ProductFormValues["preOrderStatus"])}
                  >
                    <option value="accepting">Accepting Orders</option>
                    <option value="closed">Closed</option>
                    <option value="arrived">Arrived</option>
                  </select>
                </div>
              </>
            ) : null}
          </div>
        </Section>

        <Section title="Media">
          <div className="grid gap-4">
            <ProductImageManager
              ref={imageManagerRef}
              value={values.media}
              onChange={(next) => onChange("media", next)}
              onStateChange={onImageStateChange}
              maxImages={MAX_PRODUCT_IMAGES}
              hoverImage={values.hoverImage}
              onHoverImageChange={(url) => onChange("hoverImage", url)}
            />
            {/*
              The hover image is chosen from the images above, not typed in. The URL
              field that used to sit here accepted any address, including one for an
              image this product does not have — a link to nothing, which the storefront
              then had to filter out. A button on the image itself cannot reference
              something that is not there.
            */}
            <p className="text-xs leading-5 text-muted-foreground">
              Use <span className="font-medium">Set as hover</span> on an image above to
              choose the hover image. It is no longer entered as a URL.
            </p>
            {isMediaProcessing ? (
              <div className="rounded-2xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">
                Image uploads are still in progress. You can keep editing the rest of the form.
              </div>
            ) : null}
            {hasMediaErrors ? (
              <div className="rounded-2xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">
                Resolve the failed image uploads before saving the product.
              </div>
            ) : null}
          </div>
        </Section>

        {currentProductId ? (
          <CrossSellRecommendationsSection
            values={values}
            onChange={onChange}
            currentProductId={currentProductId}
          />
        ) : null}

        <Section title="Product Flags">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-3 text-sm">
              <input
                type="checkbox"
                checked={values.isBestSeller}
                onChange={(event) => onChange("isBestSeller", event.target.checked)}
              />
              Best seller
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-3 text-sm">
              <input
                type="checkbox"
                checked={values.isNewArrival}
                onChange={(event) => onChange("isNewArrival", event.target.checked)}
              />
              New arrival
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-line bg-surface-soft px-3 py-3 text-sm">
              <input
                type="checkbox"
                checked={values.isPopularPick}
                onChange={(event) => onChange("isPopularPick", event.target.checked)}
              />
              Popular pick
            </label>
          </div>
        </Section>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Image uploads are optimized in the browser, sent through the backend media endpoint, and
          the first image stays the main product image.
        </p>
        <div className="flex items-center gap-2">
          {onCancel ? (
            <Button variant="outline" type="button" onClick={onCancel} disabled={isSaving}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" disabled={isSaving || isMediaProcessing || hasMediaErrors || highlightUploads > 0}>
            {isSaving ? "Saving..." : submitLabel}
          </Button>
        </div>
      </div>
      </form>

      <DuplicateProductsDialog
        open={duplicateConfirmOpen}
        matches={duplicateMatches}
        onCancelReview={cancelAndReviewDuplicates}
        onContinue={continueAnywayFromDialog}
      />
    </>
  );
}
