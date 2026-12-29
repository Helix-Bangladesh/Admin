"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
    formatStockChange,
    getInventoryTransactionClass,
    INVENTORY_TRANSACTION_LABELS,
    type InventoryTransaction,
} from "@/lib/types/inventory";
import { cn } from "@/lib/utils";

function formatDateTime(value?: string) {
    if (!value) {
        return "-";
    }

    return new Date(value).toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function actorLabel(transaction: InventoryTransaction) {
    const role = transaction.performedByRole ? transaction.performedByRole : "system";
    return `${transaction.performedByName ?? "Unknown"} (${role})`;
}

function referenceLabel(transaction: InventoryTransaction) {
    if (!transaction.referenceType) {
        return null;
    }

    const reference = transaction.referenceType.replace(/_/g, " ");
    const identifier = transaction.referenceId ? ` #${transaction.referenceId.slice(-6)}` : "";
    return `via ${reference}${identifier}`;
}

export function InventoryChangeIndicator({ quantityChange }: { quantityChange: number }) {
    const isIncrease = quantityChange > 0;
    const isFlat = quantityChange === 0;
    const Icon = isFlat ? Minus : isIncrease ? ArrowUpRight : ArrowDownRight;

    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 text-sm font-semibold",
                isFlat ? "text-ink-soft" : isIncrease ? "text-success" : "text-accent-dark",
            )}
        >
            <Icon className="h-4 w-4" />
            {formatStockChange(quantityChange)}
        </span>
    );
}

export function InventoryTransactionRow({
    transaction,
    showItemName = false,
}: {
    transaction: InventoryTransaction;
    showItemName?: boolean;
}) {
    const reference = referenceLabel(transaction);

    return (
        <div className="flex flex-col gap-3 px-1 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                    <Badge
                        className={cn(
                            "px-2.5 py-1 text-[11px] font-semibold uppercase",
                            getInventoryTransactionClass(transaction.transactionType),
                        )}
                    >
                        {INVENTORY_TRANSACTION_LABELS[transaction.transactionType]}
                    </Badge>
                    {transaction.itemType === "combo" ? <Badge variant="outline">Combo</Badge> : null}
                    {showItemName ? (
                        <span className="truncate text-sm font-semibold text-ink">{transaction.itemName}</span>
                    ) : null}
                </div>
                <p className="line-clamp-2 text-sm leading-6 text-ink-soft">
                    {transaction.reason ?? INVENTORY_TRANSACTION_LABELS[transaction.transactionType]}
                    {transaction.note ? ` — ${transaction.note}` : ""}
                </p>
                <p className="text-xs text-ink-soft">
                    {formatDateTime(transaction.createdAt)} · {actorLabel(transaction)}
                    {reference ? ` · ${reference}` : ""}
                </p>
            </div>

            <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-1">
                <InventoryChangeIndicator quantityChange={transaction.quantityChange} />
                <span className="text-xs text-ink-soft">
                    {transaction.previousQuantity} → <span className="font-semibold text-ink">{transaction.newQuantity}</span>
                </span>
            </div>
        </div>
    );
}

export function InventoryTransactionList({
    transactions,
    showItemName = false,
    emptyMessage = "No stock movements recorded for this filter yet.",
}: {
    transactions: InventoryTransaction[];
    showItemName?: boolean;
    emptyMessage?: string;
}) {
    if (transactions.length === 0) {
        return (
            <p className="rounded-[22px] border border-dashed border-line bg-surface-soft px-4 py-6 text-center text-sm text-ink-soft">
                {emptyMessage}
            </p>
        );
    }

    return (
        <div className="divide-y divide-line">
            {transactions.map((transaction) => (
                <InventoryTransactionRow
                    key={transaction.id}
                    transaction={transaction}
                    showItemName={showItemName}
                />
            ))}
        </div>
    );
}
