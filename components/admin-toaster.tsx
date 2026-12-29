"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { removeAdminToast, useAdminToasts } from "@/lib/admin-toast";

const ICONS = {
  success: CheckCircle2,
  info: Info,
  error: AlertCircle,
} as const;

const COLORS = {
  success: "text-success",
  info: "text-info",
  error: "text-danger",
} as const;

export function AdminToaster() {
  const toasts = useAdminToasts();

  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-[100] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.type];
        return (
          <div
            key={toast.id}
            className="admin-glass-strong admin-modal-panel pointer-events-auto flex w-full items-center gap-3 rounded-[20px] px-4 py-3"
          >
            <Icon className={`h-5 w-5 flex-shrink-0 ${COLORS[toast.type]}`} />
            <p className="flex-1 text-sm font-medium text-foreground">{toast.message}</p>
            <button
              type="button"
              onClick={() => removeAdminToast(toast.id)}
              className="text-foreground/40 transition-colors hover:text-foreground"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
