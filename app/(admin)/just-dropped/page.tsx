"use client";

/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";
import {
    ArrowDown,
    ArrowUp,
    Check,
    Loader2,
    Plus,
    RefreshCw,
    Save,
    Search,
    X,
} from "lucide-react";
import { formatApiError } from "@/lib/api-errors";
import { AdminAlert, AdminPage } from "@/components/admin-ui";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useJustDropped, useUpdateJustDropped } from "@/hooks/use-just-dropped";
import { useProducts } from "@/hooks/use-products";
import type { JustDroppedSettings } from "@/lib/types/just-dropped";
import type { Product } from "@/lib/types/product";
import { cn } from "@/lib/utils";

const MAX_PRODUCTS = 6;
const PAGE_DESCRIPTION =
    "Choose which trending products appear in the Just dropped section on the storefront homepage. Selected products show in this exact order.";

const productName = (product: Product) => product.name || product.title || "Untitled product";
const taka = (value: number) => `৳${value.toLocaleString("en-IN")}`;

function productImage(product?: Product) {
    return product?.images?.[0] || product?.media?.[0]?.url || "";
}

function ProductThumb({ product }: { product?: Product }) {
    const image = productImage(product);
    return (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#e8e8e5] bg-[#f4f4f2] text-xs font-semibold text-[#79797f]">
            {image ? (
                <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
                (product ? productName(product).slice(0, 1) : "?").toUpperCase()
            )}
        </span>
    );
}

export default function JustDroppedPage() {
    const { data, isLoading, isError, error, refetch } = useJustDropped();

    return (
        <AdminPage>
            {isLoading ? (
                <>
                    <PageHeader title="Just Dropped" description={PAGE_DESCRIPTION} />
                    <Card>
                        <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Loading Just Dropped...
                        </CardContent>
                    </Card>
                </>
            ) : isError ? (
                <>
                    <PageHeader title="Just Dropped" description={PAGE_DESCRIPTION} />
                    <AdminAlert title="Unable to load Just Dropped">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span>{error?.message || "The Just Dropped API returned an error."}</span>
                            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                                <RefreshCw className="h-4 w-4" />
                                Retry
                            </Button>
                        </div>
                    </AdminAlert>
                </>
            ) : data ? (
                <JustDroppedForm initialSettings={data} />
            ) : (
                <>
                    <PageHeader title="Just Dropped" description={PAGE_DESCRIPTION} />
                    <AdminAlert title="Unable to load Just Dropped">
                        The Just Dropped API returned an empty response.
                    </AdminAlert>
                </>
            )}
        </AdminPage>
    );
}

function JustDroppedForm({ initialSettings }: { initialSettings: JustDroppedSettings }) {
    const updateSettings = useUpdateJustDropped();
    const {
        data: productData,
        isLoading: productsLoading,
        isError: productsError,
        refetch: refetchProducts,
    } = useProducts({ page: 1, limit: 100 });
    const products = useMemo(() => productData?.products ?? [], [productData]);
    const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);

    const [productIds, setProductIds] = useState<string[]>(initialSettings.productIds);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState<{ tone: "success" | "danger" | "warning"; message: string } | null>(null);

    const selectedProducts = useMemo(
        () => productIds.map((id) => productById.get(id)),
        [productIds, productById],
    );

    const visibleProducts = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return products;
        return products.filter((product) =>
            [productName(product), product.category, product.brand]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(term)),
        );
    }, [products, search]);

    const validationError = productIds.length > MAX_PRODUCTS
        ? `Choose at most ${MAX_PRODUCTS} products. Remove ${productIds.length - MAX_PRODUCTS} to save.`
        : null;

    const dirty =
        productIds.length !== initialSettings.productIds.length ||
        productIds.some((id, index) => id !== initialSettings.productIds[index]);

    const clearStatus = () => {
        if (status) setStatus(null);
    };

    function toggleProduct(id: string) {
        if (productIds.includes(id)) {
            setProductIds((current) => current.filter((item) => item !== id));
            clearStatus();
            return;
        }

        if (productIds.length >= MAX_PRODUCTS) {
            setStatus({
                tone: "warning",
                message: `You can show up to ${MAX_PRODUCTS} products in Just dropped. Remove one before adding another.`,
            });
            return;
        }

        setProductIds((current) => [...current, id]);
        clearStatus();
    }

    function moveProduct(index: number, direction: -1 | 1) {
        const target = index + direction;
        if (target < 0 || target >= productIds.length) return;

        setProductIds((current) => {
            const next = [...current];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
        clearStatus();
    }

    function removeProduct(id: string) {
        setProductIds((current) => current.filter((item) => item !== id));
        clearStatus();
    }

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (validationError) return;
        setStatus(null);

        try {
            await updateSettings.mutateAsync({ productIds });
            setStatus({ tone: "success", message: "Saved. The homepage Just dropped section updates within a minute." });
        } catch (requestError) {
            setStatus({ tone: "danger", message: formatApiError(requestError, "Unable to save Just dropped.") });
        }
    };

    const saveButton = (
        <Button type="submit" form="just-dropped-form" disabled={updateSettings.isPending || Boolean(validationError)}>
            {updateSettings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Just Dropped
        </Button>
    );

    return (
        <>
            <PageHeader
                title="Just Dropped"
                description={PAGE_DESCRIPTION}
                action={
                    <div className="flex items-center gap-2">
                        {dirty ? <span className="hidden text-xs font-medium text-[#b90f15] sm:inline">Unsaved changes</span> : null}
                        {saveButton}
                    </div>
                }
            />

            <form id="just-dropped-form" className="space-y-5" onSubmit={onSubmit}>
                {status ? <AdminAlert tone={status.tone}>{status.message}</AdminAlert> : null}
                {validationError ? <AdminAlert tone="warning">{validationError}</AdminAlert> : null}

                <Card>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                        <p className="text-sm font-medium">
                            {productIds.length > 0
                                ? `${productIds.length} of ${MAX_PRODUCTS} products selected`
                                : "No products selected yet — the newest products will show automatically"}
                        </p>
                        <p className="text-xs text-[#55555b]">
                            {dirty ? "Unsaved changes" : "Up to date"}
                        </p>
                    </CardContent>
                </Card>

                <div className="grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-3">
                            <CardTitle>
                                Selected products ({productIds.length}/{MAX_PRODUCTS})
                            </CardTitle>
                            {productIds.length > 0 ? (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setProductIds([]);
                                        clearStatus();
                                    }}
                                >
                                    Clear all
                                </Button>
                            ) : null}
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <p className="text-xs text-[#55555b]">
                                These products appear in the Just dropped section on the homepage in this exact order. If you
                                leave this empty, the storefront automatically shows up to {MAX_PRODUCTS} of the newest products.
                            </p>

                            {selectedProducts.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-[#e8e8e5] px-4 py-8 text-center text-sm text-[#55555b]">
                                    No products selected yet. Add products from the list beside this panel.
                                </div>
                            ) : (
                                <ol className="space-y-2">
                                    {selectedProducts.map((product, index) => {
                                        const id = productIds[index];
                                        const stock = product?.stock ?? 0;
                                        return (
                                            <li
                                                key={id}
                                                className="flex items-center gap-3 rounded-xl border border-[#e8e8e5] bg-white p-3"
                                            >
                                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#fce5e6] text-xs font-semibold text-[#b90f15]">
                                                    {index + 1}
                                                </span>
                                                <ProductThumb product={product} />
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-medium">
                                                        {product ? productName(product) : "Product unavailable"}
                                                    </p>
                                                    {product ? (
                                                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#55555b]">
                                                            <span className="font-medium text-[#0b0b0c]">{taka(product.price)}</span>
                                                            <span className={stock > 0 ? "" : "text-[#b90f15]"}>
                                                                {stock > 0 ? `${stock} in stock` : "Out of stock"}
                                                            </span>
                                                        </p>
                                                    ) : (
                                                        <p className="mt-0.5 truncate text-xs text-[#55555b]">ID: {id}</p>
                                                    )}
                                                </div>
                                                <div className="flex shrink-0 items-center gap-1">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="px-2"
                                                        aria-label={`Move ${product ? productName(product) : "product"} up`}
                                                        title="Move up"
                                                        disabled={index === 0}
                                                        onClick={() => moveProduct(index, -1)}
                                                    >
                                                        <ArrowUp className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="px-2"
                                                        aria-label={`Move ${product ? productName(product) : "product"} down`}
                                                        title="Move down"
                                                        disabled={index === selectedProducts.length - 1}
                                                        onClick={() => moveProduct(index, 1)}
                                                    >
                                                        <ArrowDown className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="px-2 text-[#b90f15] hover:bg-[#fef3f3] hover:text-[#b90f15]"
                                                        aria-label={`Remove ${product ? productName(product) : "product"}`}
                                                        title="Remove"
                                                        onClick={() => removeProduct(id)}
                                                    >
                                                        <X className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ol>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Add products</CardTitle>
                            <p className="mt-1 text-xs text-[#55555b]">
                                Search products and add up to {MAX_PRODUCTS} to Just dropped.
                            </p>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#79797f]" />
                                <Input
                                    className="pl-9"
                                    placeholder="Search by product name, brand or category"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#55555b]">
                                <span>
                                    Showing {visibleProducts.length} of {products.length} products
                                </span>
                                {search ? (
                                    <button
                                        type="button"
                                        className="font-medium text-[#b90f15] hover:underline"
                                        onClick={() => setSearch("")}
                                    >
                                        Reset search
                                    </button>
                                ) : null}
                            </div>

                            <ul className="max-h-[560px] divide-y divide-[#e8e8e5] overflow-y-auto rounded-xl border border-[#e8e8e5]">
                                {productsLoading ? (
                                    <li className="flex items-center gap-2 px-4 py-6 text-sm text-[#55555b]">
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Loading products...
                                    </li>
                                ) : productsError ? (
                                    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-[#55555b]">
                                        <span>Unable to load products.</span>
                                        <Button type="button" variant="outline" size="sm" onClick={() => void refetchProducts()}>
                                            <RefreshCw className="h-4 w-4" />
                                            Retry
                                        </Button>
                                    </li>
                                ) : visibleProducts.length === 0 ? (
                                    <li className="px-4 py-6 text-center text-sm text-[#55555b]">No products found.</li>
                                ) : (
                                    visibleProducts.map((product) => {
                                        const selected = productIds.includes(product.id);
                                        const atLimit = !selected && productIds.length >= MAX_PRODUCTS;
                                        const stock = product.stock ?? 0;
                                        return (
                                            <li
                                                key={product.id}
                                                className={cn(
                                                    "flex items-center gap-3 px-3 py-2.5",
                                                    selected && "bg-[#f5f5f3]",
                                                )}
                                            >
                                                <ProductThumb product={product} />
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-medium">{productName(product)}</p>
                                                    <p className="truncate text-xs text-[#79797f]">
                                                        {[product.brand, product.category].filter(Boolean).join(" · ")}
                                                    </p>
                                                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#55555b]">
                                                        <span className="font-medium text-[#0b0b0c]">{taka(product.price)}</span>
                                                        <span className={stock > 0 ? "" : "text-[#b90f15]"}>
                                                            {stock > 0 ? `${stock} in stock` : "Out of stock"}
                                                        </span>
                                                    </p>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant={selected ? "secondary" : "outline"}
                                                    size="sm"
                                                    disabled={atLimit}
                                                    title={
                                                        selected
                                                            ? "Remove from Just dropped"
                                                            : atLimit
                                                              ? `Remove a product first (max ${MAX_PRODUCTS})`
                                                              : "Add to Just dropped"
                                                    }
                                                    aria-label={
                                                        selected
                                                            ? `Remove ${productName(product)} from Just dropped`
                                                            : `Add ${productName(product)} to Just dropped`
                                                    }
                                                    className={cn(
                                                        "shrink-0",
                                                        selected && "border-[#e5161d] bg-[#f5f5f3] text-[#b90f15]",
                                                        !selected && !atLimit && "border-[#e5161d] text-[#b90f15] hover:bg-[#f5f5f3]",
                                                    )}
                                                    onClick={() => toggleProduct(product.id)}
                                                >
                                                    {selected ? (
                                                        <>
                                                            <Check className="h-4 w-4" />
                                                            Added
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Plus className="h-4 w-4" />
                                                            Add
                                                        </>
                                                    )}
                                                </Button>
                                            </li>
                                        );
                                    })
                                )}
                            </ul>
                        </CardContent>
                    </Card>
                </div>

                <div className="flex justify-end">{saveButton}</div>
            </form>
        </>
    );
}
