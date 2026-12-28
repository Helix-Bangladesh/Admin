"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useInventoryAction } from "@/hooks/use-inventory";
import { formatApiError } from "@/lib/api-errors";
import {
    getInventoryManualAction,
    INVENTORY_MANUAL_ACTIONS,
    type InventoryManualAction,
} from "@/lib/types/inventory";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type InventoryActionTarget = {
    id: string;
    type: "product" | "combo";
    name: string;
    stock: number;
};

type InventoryActionDialogProps = {
    target: InventoryActionTarget;
    initialAction?: InventoryManualAction;
    onClose: () => void;
    onSuccess: (message: string) => void;
};

/**
 * Records a manual stock movement. The dialog never writes stock directly — it
 * posts a movement so the backend can update stock and the ledger atomically.
 */
export function InventoryActionDialog({
    target,
    initialAction = "stock-in",
    onClose,
    onSuccess,
}: InventoryActionDialogProps) {
    const [action, setAction] = useState<InventoryManualAction>(initialAction);
    const [amount, setAmount] = useState("");
    const [reason, setReason] = useState("");
    const [note, setNote] = useState("");
    const [validationError, setValidationError] = useState<string | null>(null);
    const actionMutation = useInventoryAction();

    const meta = getInventoryManualAction(action) ?? INVENTORY_MANUAL_ACTIONS[0];
    const isSaving = actionMutation.isPending;
    const parsedAmount = amount.trim() === "" ? null : Number(amount.trim());
    const isAmountValid = parsedAmount !== null && Number.isInteger(parsedAmount);

    const projectedStock =
        isAmountValid && parsedAmount !== null
            ? meta.isDelta
                ? target.stock + (meta.direction === "decrease" ? -parsedAmount : parsedAmount)
                : parsedAmount
            : null;

    const overdrawsStock =
        meta.isDelta && meta.direction === "decrease" && isAmountValid && parsedAmount !== null
            ? parsedAmount > target.stock
            : false;

    function switchAction(nextAction: InventoryManualAction) {
        setAction(nextAction);
        setAmount("");
        setReason("");
        setNote("");
        setValidationError(null);
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (parsedAmount === null) {
            setValidationError(meta.isDelta ? "Enter a quantity." : "Enter the counted stock.");
            return;
        }

        if (!Number.isInteger(parsedAmount)) {
            setValidationError("Use a whole number.");
            return;
        }

        if (meta.isDelta && parsedAmount <= 0) {
            setValidationError(`${meta.quantityLabel} must be greater than zero.`);
            return;
        }

        if (!meta.isDelta && parsedAmount < 0) {
            setValidationError("Counted stock cannot be negative.");
            return;
        }

        if (!meta.isDelta && parsedAmount === target.stock) {
            setValidationError("Stock is already at that quantity, so there is nothing to record.");
            return;
        }

        if (overdrawsStock) {
            setValidationError(
                `Only ${target.stock} in stock, so ${parsedAmount} cannot be removed.`,
            );
            return;
        }

        setValidationError(null);

        try {
            const result = await actionMutation.mutateAsync({
                action,
                itemType: target.type,
                itemId: target.id,
                quantity: meta.isDelta ? parsedAmount : undefined,
                targetStock: meta.isDelta ? undefined : parsedAmount,
                reason: reason.trim() === "" ? undefined : reason.trim(),
                note: note.trim() === "" ? undefined : note.trim(),
            });

            onSuccess(result.message);
        } catch (error) {
            setValidationError(formatApiError(error, "Unable to record this stock movement."));
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 px-4 py-6 sm:items-center">
            <div className="w-full max-h-[calc(100dvh-3rem)] max-w-2xl overflow-y-auto rounded-2xl border border-border bg-white p-5 shadow-lg">
                <h3 className="text-lg font-semibold text-[#0b0b0c]">Record Stock Movement</h3>
                <p className="mt-1 text-sm text-[#55555b]">
                    {target.name} · Current stock <span className="font-semibold text-[#0b0b0c]">{target.stock}</span>
                </p>

                <form className="mt-4 space-y-5" onSubmit={handleSubmit}>
                    <div>
                        <p className="text-sm font-medium text-[#0b0b0c]">Movement type</p>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {INVENTORY_MANUAL_ACTIONS.map((option) => (
                                <button
                                    key={option.action}
                                    type="button"
                                    onClick={() => switchAction(option.action)}
                                    disabled={isSaving}
                                    className={cn(
                                        "rounded-xl border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-70",
                                        option.action === action
                                            ? "border-[#e5161d] bg-[#f4f4f2]"
                                            : "border-[#e8e8e5] bg-white hover:border-[#e5161d]/60",
                                    )}
                                >
                                    <span className="block text-sm font-semibold text-[#0b0b0c]">{option.label}</span>
                                    <span className="mt-0.5 block text-xs leading-5 text-[#55555b]">{option.description}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-[#0b0b0c]" htmlFor="inventory-movement-amount">
                                {meta.quantityLabel}
                            </label>
                            <Input
                                id="inventory-movement-amount"
                                inputMode="numeric"
                                type="number"
                                min={meta.isDelta ? 1 : 0}
                                step={1}
                                value={amount}
                                onChange={(event) => {
                                    setAmount(event.target.value);
                                    if (validationError) {
                                        setValidationError(null);
                                    }
                                }}
                                placeholder={meta.isDelta ? "e.g. 12" : String(target.stock)}
                                disabled={isSaving}
                            />
                            <p className="text-xs text-[#55555b]">
                                {meta.isDelta
                                    ? `Stock will ${meta.direction === "decrease" ? "decrease" : "increase"} by this amount.`
                                    : "The recorded stock becomes exactly this counted quantity."}
                            </p>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-[#0b0b0c]" htmlFor="inventory-movement-reason">
                                Reason <span className="font-normal text-[#55555b]">(optional)</span>
                            </label>
                            <Input
                                id="inventory-movement-reason"
                                value={reason}
                                onChange={(event) => setReason(event.target.value)}
                                placeholder={meta.defaultReason}
                                maxLength={300}
                                disabled={isSaving}
                            />
                            <p className="text-xs text-[#55555b]">Defaults to “{meta.defaultReason}”.</p>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-[#0b0b0c]" htmlFor="inventory-movement-note">
                            Note <span className="font-normal text-[#55555b]">(optional)</span>
                        </label>
                        <Input
                            id="inventory-movement-note"
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder="Reference, supplier, or context for the audit trail"
                            maxLength={1000}
                            disabled={isSaving}
                        />
                    </div>

                    <div className="rounded-xl border border-[#e8e8e5] bg-[#ffffff] px-4 py-3 text-sm text-[#55555b]">
                        {projectedStock === null ? (
                            <>This movement will be recorded against the item’s ledger entry, and stock updates atomically with it.</>
                        ) : (
                            <>
                                Stock {target.stock} →{" "}
                                <span className={cn("font-semibold", projectedStock < 0 ? "text-[#b90f15]" : "text-[#0b0b0c]")}>
                                    {projectedStock}
                                </span>
                                {projectedStock < 0 ? " (not allowed — stock can never go negative)" : null}
                            </>
                        )}
                    </div>

                    {overdrawsStock ? (
                        <div className="flex items-start gap-3 rounded-xl border border-[#eadfc8] bg-[#fff3df] px-4 py-3 text-sm text-[#b76e00]">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>Only {target.stock} units are available, so this quantity will be rejected.</span>
                        </div>
                    ) : null}

                    {validationError ? (
                        <div className="rounded-xl border border-[#f9c9cb] bg-[#fef3f3] px-4 py-3 text-sm text-[#b90f15]">
                            {validationError}
                        </div>
                    ) : null}

                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isSaving}>
                            {isSaving ? "Recording..." : `Record ${meta.label}`}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
