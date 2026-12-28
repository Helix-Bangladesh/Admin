"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, RefreshCw } from "lucide-react";
import {
    AdminAlert,
    AdminField,
    AdminFilterBar,
    AdminPage,
    AdminPagination,
    AdminSelect,
    AdminTableShell,
} from "@/components/admin-ui";
import { InventoryTransactionList } from "@/components/inventory-transaction-list";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useInventoryTransactions } from "@/hooks/use-inventory";
import {
    INVENTORY_TRANSACTION_LABELS,
    INVENTORY_TRANSACTION_TYPES,
    type InventoryItemType,
    type InventoryTransactionType,
} from "@/lib/types/inventory";

const LEDGER_PAGE_SIZE = 25;

/** Read-only audit trail across every product and combo. */
export default function InventoryLedgerPage() {
    const [transactionType, setTransactionType] = useState<InventoryTransactionType | "all">("all");
    const [itemType, setItemType] = useState<InventoryItemType | "all">("all");
    const [sort, setSort] = useState<"newest" | "oldest">("newest");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [page, setPage] = useState(1);

    const query = useMemo(
        () => ({
            transactionType: transactionType === "all" ? undefined : transactionType,
            itemType: itemType === "all" ? undefined : itemType,
            sort,
            from: from === "" ? undefined : new Date(`${from}T00:00:00`).toISOString(),
            to: to === "" ? undefined : new Date(`${to}T23:59:59`).toISOString(),
            page,
            limit: LEDGER_PAGE_SIZE,
        }),
        [from, itemType, page, sort, to, transactionType],
    );

    const { data, isLoading, isFetching, isError, error, refetch } = useInventoryTransactions(query);

    const transactions = data?.items ?? [];
    const totalPages = data?.totalPages ?? 1;
    const hasFilters =
        transactionType !== "all" || itemType !== "all" || sort !== "newest" || from !== "" || to !== "";

    const resetFilters = () => {
        setTransactionType("all");
        setItemType("all");
        setSort("newest");
        setFrom("");
        setTo("");
        setPage(1);
    };

    return (
        <AdminPage>
            <PageHeader
                title="Inventory Ledger"
                description="Every stock movement — orders, cancellations, and manual corrections — is recorded here as an immutable audit entry."
                action={
                    <Button variant="outline" type="button" onClick={() => refetch()}>
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </Button>
                }
            />

            <AdminFilterBar className="xl:[&>div]:grid-cols-4 2xl:[&>div]:grid-cols-5">
                <AdminField label="Movement type">
                    <AdminSelect
                        value={transactionType}
                        onChange={(event) => {
                            setTransactionType(event.target.value as InventoryTransactionType | "all");
                            setPage(1);
                        }}
                    >
                        <option value="all">All movements</option>
                        {INVENTORY_TRANSACTION_TYPES.map((type) => (
                            <option key={type} value={type}>
                                {INVENTORY_TRANSACTION_LABELS[type]}
                            </option>
                        ))}
                    </AdminSelect>
                </AdminField>
                <AdminField label="Item type">
                    <AdminSelect
                        value={itemType}
                        onChange={(event) => {
                            setItemType(event.target.value as InventoryItemType | "all");
                            setPage(1);
                        }}
                    >
                        <option value="all">Products &amp; combos</option>
                        <option value="product">Products</option>
                        <option value="combo">Combos</option>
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
                <AdminField label="From">
                    <input
                        type="date"
                        value={from}
                        onChange={(event) => {
                            setFrom(event.target.value);
                            setPage(1);
                        }}
                        className="flex h-10 w-full rounded-md border border-[#e8e8e5] bg-white px-3 py-2 text-sm text-[#0b0b0c] shadow-sm outline-none transition-colors focus:border-[#e5161d] focus:ring-2 focus:ring-[#e5161d]/20"
                    />
                </AdminField>
                <AdminField label="To">
                    <input
                        type="date"
                        value={to}
                        onChange={(event) => {
                            setTo(event.target.value);
                            setPage(1);
                        }}
                        className="flex h-10 w-full rounded-md border border-[#e8e8e5] bg-white px-3 py-2 text-sm text-[#0b0b0c] shadow-sm outline-none transition-colors focus:border-[#e5161d] focus:ring-2 focus:ring-[#e5161d]/20"
                    />
                </AdminField>
            </AdminFilterBar>

            <Card>
                <CardContent className="space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2 text-sm text-[#55555b]">
                            <BookOpen className="h-4 w-4" />
                            {isLoading ? "Loading ledger..." : `${data?.total ?? 0} recorded movements`}
                            {isFetching && !isLoading ? " · refreshing" : ""}
                        </div>
                        <div className="flex items-center gap-2">
                            {hasFilters ? (
                                <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                                    Clear filters
                                </Button>
                            ) : null}
                            <Button type="button" variant="outline" size="sm" asChild>
                                <Link href="/inventory">Back to inventory</Link>
                            </Button>
                        </div>
                    </div>

                    {isError ? (
                        <AdminAlert title="Unable to load the ledger" tone="danger">
                            {error?.message || "The inventory API returned an error."}
                        </AdminAlert>
                    ) : isLoading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 5 }).map((_, index) => (
                                <div key={index} className="h-20 animate-pulse rounded-xl bg-[#ebebe8]" />
                            ))}
                        </div>
                    ) : (
                        <AdminTableShell className="bg-white">
                            <div className="px-4 sm:px-5">
                                <InventoryTransactionList
                                    transactions={transactions}
                                    showItemName
                                    emptyMessage="No stock movements match these filters."
                                />
                            </div>
                        </AdminTableShell>
                    )}

                    <AdminPagination
                        page={data?.page ?? page}
                        totalPages={totalPages}
                        onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
                        onNext={() => setPage((current) => Math.min(current + 1, totalPages))}
                    />
                </CardContent>
            </Card>
        </AdminPage>
    );
}
