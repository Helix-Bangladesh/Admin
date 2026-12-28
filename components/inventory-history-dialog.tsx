"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { AdminAlert, AdminField, AdminPagination, AdminSelect } from "@/components/admin-ui";
import { InventoryTransactionList } from "@/components/inventory-transaction-list";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useInventoryItemHistory } from "@/hooks/use-inventory";
import { getInventoryStockStatus } from "@/lib/inventory";
import {
    INVENTORY_TRANSACTION_LABELS,
    INVENTORY_TRANSACTION_TYPES,
    type InventoryTransactionType,
} from "@/lib/types/inventory";

const HISTORY_PAGE_SIZE = 20;

export type InventoryHistoryTarget = {
    id: string;
    type: "product" | "combo";
    name: string;
    stock: number;
    effectiveLowStockThreshold: number;
};

/** Immutable audit trail for a single product or combo. */
export function InventoryHistoryDialog({
    target,
    onClose,
}: {
    target: InventoryHistoryTarget;
    onClose: () => void;
}) {
    const [typeFilter, setTypeFilter] = useState<InventoryTransactionType | "all">("all");
    const [sort, setSort] = useState<"newest" | "oldest">("newest");
    const [page, setPage] = useState(1);

    const { data, isLoading, isFetching, isError, error, refetch } = useInventoryItemHistory(
        target.type,
        target.id,
        {
            transactionType: typeFilter === "all" ? undefined : typeFilter,
            sort,
            page,
            limit: HISTORY_PAGE_SIZE,
        },
    );

    const snapshot = data?.item;
    const currentStock = snapshot?.stock ?? target.stock;
    const threshold = snapshot?.effectiveLowStockThreshold ?? target.effectiveLowStockThreshold;
    const transactions = data?.items ?? [];
    const totalPages = data?.totalPages ?? 1;

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 px-4 py-6 sm:items-center">
            <div className="w-full max-h-[calc(100dvh-3rem)] max-w-3xl overflow-y-auto rounded-2xl border border-border bg-white p-5 shadow-lg">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                        <h3 className="truncate text-lg font-semibold text-[#0b0b0c]">{target.name}</h3>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            <Badge variant="outline">{target.type === "combo" ? "Combo" : "Product"}</Badge>
                            <StatusBadge label={getInventoryStockStatus(currentStock, threshold)} />
                            <span className="text-sm text-[#55555b]">
                                Current stock <span className="font-semibold text-[#0b0b0c]">{currentStock}</span> · Threshold{" "}
                                {threshold}
                            </span>
                        </div>
                    </div>
                    <Button type="button" variant="outline" onClick={onClose}>
                        Close
                    </Button>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <AdminField label="Movement type">
                        <AdminSelect
                            value={typeFilter}
                            onChange={(event) => {
                                setTypeFilter(event.target.value as InventoryTransactionType | "all");
                                setPage(1);
                            }}
                        >
                            <option value="all">All movements</option>
                            {INVENTORY_TRANSACTION_TYPES.map((transactionType) => (
                                <option key={transactionType} value={transactionType}>
                                    {INVENTORY_TRANSACTION_LABELS[transactionType]}
                                </option>
                            ))}
                        </AdminSelect>
                    </AdminField>
                    <AdminField label="Order">
                        <AdminSelect
                            value={sort}
                            onChange={(event) => {
                                setSort(event.target.value as "newest" | "oldest");
                                setPage(1);
                            }}
                        >
                            <option value="newest">Newest first</option>
                            <option value="oldest">Oldest first</option>
                        </AdminSelect>
                    </AdminField>
                </div>

                <div className="mt-5 max-h-[52vh] overflow-y-auto pr-1">
                    {isError ? (
                        <AdminAlert title="Unable to load movement history" tone="danger">
                            {error?.message || "The inventory API returned an error."}
                            <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
                                <RefreshCw className="h-4 w-4" />
                                Retry
                            </Button>
                        </AdminAlert>
                    ) : isLoading ? (
                        <div className="space-y-3 py-4">
                            {Array.from({ length: 4 }).map((_, index) => (
                                <div key={index} className="h-16 animate-pulse rounded-xl bg-[#ebebe8]" />
                            ))}
                        </div>
                    ) : (
                        <>
                            {isFetching ? <p className="pb-2 text-xs text-[#55555b]">Refreshing history...</p> : null}
                            <InventoryTransactionList
                                transactions={transactions}
                                emptyMessage="No stock movements match this filter. Movements recorded before the ledger was introduced are not backfilled."
                            />
                        </>
                    )}
                </div>

                <div className="mt-4">
                    <AdminPagination
                        page={data?.page ?? page}
                        totalPages={totalPages}
                        onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
                        onNext={() => setPage((current) => Math.min(current + 1, totalPages))}
                    />
                </div>

                <p className="mt-3 text-xs text-[#55555b]">
                    Ledger rows are immutable audit records — corrections are recorded as new movement entries.
                </p>
            </div>
        </div>
    );
}
