"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type StockDialogProps = {
  open: boolean;
  title: string;
  currentStock: number;
  isSaving?: boolean;
  error?: string | null;
  onCancel: () => void;
  onSave: (stock: number) => Promise<void> | void;
};

export function StockDialog({
  open,
  title,
  currentStock,
  isSaving,
  error,
  onCancel,
  onSave,
}: StockDialogProps) {
  const [value, setValue] = useState(String(currentStock));
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = value.trim();
    if (!trimmed) {
      setValidationError("Stock quantity is required.");
      return;
    }

    if (!/^\d+$/.test(trimmed)) {
      setValidationError("Stock must be a whole number greater than or equal to 0.");
      return;
    }

    const nextStock = Number(trimmed);
    if (!Number.isInteger(nextStock) || nextStock < 0) {
      setValidationError("Stock must be a whole number greater than or equal to 0.");
      return;
    }

    setValidationError(null);
    await onSave(nextStock);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto admin-modal-backdrop px-4 py-6 sm:items-center">
      <div className="w-full max-h-[calc(100dvh-3rem)] max-w-md overflow-y-auto admin-glass-strong admin-modal-panel rounded-[28px] p-5">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Current stock: {currentStock}. Enter a new stock quantity to save.
        </p>
        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <label className="text-sm font-medium">New stock quantity</label>
            <Input
              inputMode="numeric"
              type="number"
              min={0}
              step={1}
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                if (validationError) {
                  setValidationError(null);
                }
              }}
              disabled={isSaving}
            />
          </div>

          {validationError || error ? (
            <div className="rounded-xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">
              {validationError || error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" type="button" onClick={onCancel} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save Stock"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
