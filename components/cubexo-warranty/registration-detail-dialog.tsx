"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  ExternalLink,
  FilePenLine,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import { AdminAlert, AdminField, AdminSelect } from "@/components/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addAdminToast } from "@/lib/admin-toast";
import { formatApiError } from "@/lib/api-errors";
import type {
  CubexoRegistration,
  CubexoRegistrationStatus,
  CubexoRegistrationUpdate,
} from "@/lib/types/cubexo-warranty";
import { cubexoWarrantyService } from "@/services/cubexo-warranty.service";
import { CubexoStatusBadge } from "./cubexo-status-badge";
import {
  cubexoDateInputValue,
  formatCubexoDate,
  formatCubexoDateTime,
  formatCubexoFileSize,
} from "./utils";

const REGISTRATION_STATUSES: CubexoRegistrationStatus[] = [
  "Active",
  "Expired",
  "Pending Verification",
  "Under Review",
  "Revoked",
];

type DetailPanel = "edit" | "status" | null;

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

function RegistrationDetailBody({
  registration,
  onClose,
}: {
  registration: CubexoRegistration;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [panel, setPanel] = useState<DetailPanel>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    customerName: registration.customerName,
    phoneNumber: registration.phoneNumber,
    email: registration.email ?? "",
    purchaseDate: cubexoDateInputValue(registration.purchaseDate),
    purchaseLocation: registration.purchaseLocation,
    productModel: registration.productModel ?? "",
  });
  const [statusForm, setStatusForm] = useState<{
    registrationStatus: CubexoRegistrationStatus;
    reason: string;
  }>({
    registrationStatus: registration.registrationStatus,
    reason: registration.statusReason ?? "",
  });

  const syncCaches = (updated: CubexoRegistration) => {
    queryClient.setQueryData(["cubexo-warranty", "registration", updated.id], updated);
    void queryClient.invalidateQueries({ queryKey: ["cubexo-warranty"] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload: CubexoRegistrationUpdate) =>
      cubexoWarrantyService.updateRegistration(registration.id, payload),
    onSuccess: (updated) => {
      syncCaches(updated);
      setPanel(null);
      setFormError(null);
      addAdminToast(`Registration ${updated.registrationReference} updated`);
    },
    onError: (error) => setFormError(formatApiError(error, "Could not update the registration")),
  });

  const statusMutation = useMutation({
    mutationFn: (payload: { registrationStatus: CubexoRegistrationStatus; reason?: string }) =>
      cubexoWarrantyService.updateRegistrationStatus(
        registration.id,
        payload.registrationStatus,
        payload.reason,
      ),
    onSuccess: (updated) => {
      syncCaches(updated);
      setPanel(null);
      setFormError(null);
      addAdminToast(`Status changed to ${updated.registrationStatus}`);
    },
    onError: (error) => setFormError(formatApiError(error, "Could not change the status")),
  });

  const invoiceMutation = useMutation({
    mutationFn: () => cubexoWarrantyService.downloadInvoice(registration.id),
    onError: (error) => addAdminToast(formatApiError(error, "Could not download the receipt"), "error"),
  });

  const submitEdit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    updateMutation.mutate({
      customerName: editForm.customerName.trim(),
      phoneNumber: editForm.phoneNumber.trim(),
      email: editForm.email.trim(),
      purchaseDate: editForm.purchaseDate,
      purchaseLocation: editForm.purchaseLocation.trim(),
      productModel: editForm.productModel.trim(),
    });
  };

  const submitStatus = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const reason = statusForm.reason.trim();
    if (statusForm.registrationStatus === "Revoked" && !reason) {
      setFormError("A reason is required when revoking a registration.");
      return;
    }
    statusMutation.mutate({ registrationStatus: statusForm.registrationStatus, reason: reason || undefined });
  };

  const pending = updateMutation.isPending || statusMutation.isPending;

  return (
    <div>
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-7">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            CUBEXO warranty registration
          </p>
          <h2 className="mt-1 break-all font-mono text-lg font-semibold tracking-tight text-ink sm:text-xl">
            {registration.registrationReference}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CubexoStatusBadge label={registration.warrantyStatus} />
            {registration.warrantyStatus !== registration.registrationStatus ? (
              <span className="text-xs text-ink-muted">
                Stored status: {registration.registrationStatus}
              </span>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close registration details"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-accent-pale hover:text-accent-dark"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="space-y-5 px-5 py-5 sm:px-7">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={panel === "edit" ? "default" : "outline"}
            size="sm"
            disabled={pending}
            onClick={() => {
              setFormError(null);
              if (panel !== "edit") {
                setEditForm({
                  customerName: registration.customerName,
                  phoneNumber: registration.phoneNumber,
                  email: registration.email ?? "",
                  purchaseDate: cubexoDateInputValue(registration.purchaseDate),
                  purchaseLocation: registration.purchaseLocation,
                  productModel: registration.productModel ?? "",
                });
              }
              setPanel(panel === "edit" ? null : "edit");
            }}
          >
            <FilePenLine className="h-4 w-4" />
            Edit details
          </Button>
          <Button
            type="button"
            variant={panel === "status" ? "default" : "outline"}
            size="sm"
            disabled={pending}
            onClick={() => {
              setFormError(null);
              setStatusForm({
                registrationStatus: registration.registrationStatus,
                reason: registration.statusReason ?? "",
              });
              setPanel(panel === "status" ? null : "status");
            }}
          >
            <ShieldAlert className="h-4 w-4" />
            Change status
          </Button>
          {registration.invoiceAvailable ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={invoiceMutation.isPending}
              onClick={() => invoiceMutation.mutate()}
            >
              {invoiceMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Receipt
            </Button>
          ) : null}
          <Link
            href={`/activity-logs?search=${encodeURIComponent(registration.registrationReference)}&entityType=CUBEXO_WARRANTY_REGISTRATION`}
            className="admin-btn admin-btn--ghost inline-flex h-10 items-center justify-center gap-2 px-3 text-sm sm:h-9"
          >
            <ExternalLink className="h-4 w-4" />
            Audit history
          </Link>
        </div>

        {formError ? <AdminAlert title="Action not completed">{formError}</AdminAlert> : null}

        {panel === "edit" ? (
          <form onSubmit={submitEdit} className="rounded-2xl border border-line bg-surface-bright/60 p-4 sm:p-5">
            <p className="text-sm font-semibold text-ink">Correct registration details</p>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              Changing the purchase date recalculates the warranty start and expiration dates. Every
              change is recorded in the audit log.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <AdminField label="Customer name">
                <Input
                  required
                  maxLength={120}
                  value={editForm.customerName}
                  onChange={(event) => setEditForm({ ...editForm, customerName: event.target.value })}
                />
              </AdminField>
              <AdminField label="Phone number">
                <Input
                  required
                  inputMode="tel"
                  value={editForm.phoneNumber}
                  onChange={(event) => setEditForm({ ...editForm, phoneNumber: event.target.value })}
                />
              </AdminField>
              <AdminField label="Email (optional)">
                <Input
                  type="email"
                  value={editForm.email}
                  placeholder="No email recorded"
                  onChange={(event) => setEditForm({ ...editForm, email: event.target.value })}
                />
              </AdminField>
              <AdminField label="Purchase date">
                <Input
                  required
                  type="date"
                  value={editForm.purchaseDate}
                  onChange={(event) => setEditForm({ ...editForm, purchaseDate: event.target.value })}
                />
              </AdminField>
              <AdminField label="Purchase location / shop">
                <Input
                  required
                  maxLength={160}
                  value={editForm.purchaseLocation}
                  onChange={(event) => setEditForm({ ...editForm, purchaseLocation: event.target.value })}
                />
              </AdminField>
              <AdminField label="Product model (optional)">
                <Input
                  maxLength={120}
                  value={editForm.productModel}
                  onChange={(event) => setEditForm({ ...editForm, productModel: event.target.value })}
                />
              </AdminField>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save changes
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={updateMutation.isPending} onClick={() => setPanel(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        {panel === "status" ? (
          <form onSubmit={submitStatus} className="rounded-2xl border border-line bg-surface-bright/60 p-4 sm:p-5">
            <p className="text-sm font-semibold text-ink">Update warranty status</p>
            <p className="mt-1 text-xs leading-5 text-ink-muted">
              Revoking suspends the authorized serial. Reactivating a revoked warranty returns its
              suspended serial to registered. Pending Verification and Under Review keep the serial
              reserved while the claim is investigated. The reason below is saved with the record.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
              <AdminField label="Registration status">
                <AdminSelect
                  value={statusForm.registrationStatus}
                  onChange={(event) =>
                    setStatusForm({
                      ...statusForm,
                      registrationStatus: event.target.value as CubexoRegistrationStatus,
                    })
                  }
                >
                  {REGISTRATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label={`Reason / note${statusForm.registrationStatus === "Revoked" ? " (required)" : " (optional)"}`}>
                <textarea
                  className="admin-field min-h-[92px] w-full px-3.5 py-2.5 text-sm"
                  maxLength={500}
                  value={statusForm.reason}
                  placeholder={
                    statusForm.registrationStatus === "Revoked"
                      ? "Explain why this warranty is being revoked"
                      : "Internal note about this status change"
                  }
                  onChange={(event) => setStatusForm({ ...statusForm, reason: event.target.value })}
                />
              </AdminField>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={statusMutation.isPending}>
                {statusMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Update status
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={statusMutation.isPending} onClick={() => setPanel(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        <div>
          <h3 className="text-sm font-semibold text-ink">Customer</h3>
          <dl className="mt-3 grid gap-4 rounded-2xl border border-line bg-surface-bright/40 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <Info label="Full name">{registration.customerName}</Info>
            <Info label="Phone number">
              <a href={`tel:${registration.phoneNumber}`} className="underline decoration-line underline-offset-4">
                {registration.phoneNumber}
              </a>
            </Info>
            <Info label="Email">{registration.email ?? "Not provided"}</Info>
          </dl>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">Product & purchase</h3>
          <dl className="mt-3 grid gap-4 rounded-2xl border border-line bg-surface-bright/40 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <Info label="Product name">{registration.productName}</Info>
            <Info label="Product model">{registration.productModel ?? "Not specified"}</Info>
            <Info label="Serial number">
              <span className="font-mono break-all">{registration.serialNumber}</span>
            </Info>
            <Info label="Purchase date">{formatCubexoDate(registration.purchaseDate)}</Info>
            <Info label="Purchase location / shop">{registration.purchaseLocation}</Info>
            <Info label="Receipt attached">
              {registration.invoiceAvailable && registration.invoiceFileMeta ? (
                <button
                  type="button"
                  onClick={() => invoiceMutation.mutate()}
                  disabled={invoiceMutation.isPending}
                  className="inline-flex items-center gap-1.5 text-left font-medium underline decoration-line underline-offset-4 hover:text-accent-dark disabled:opacity-60"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  <span>
                    {registration.invoiceFileMeta.originalName} (
                    {formatCubexoFileSize(registration.invoiceFileMeta.size)}) — download
                  </span>
                </button>
              ) : (
                "No receipt uploaded"
              )}
            </Info>
          </dl>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">Warranty coverage</h3>
          <dl className="mt-3 grid gap-4 rounded-2xl border border-line bg-surface-bright/40 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <Info label="Warranty start">{formatCubexoDate(registration.warrantyStartDate)}</Info>
            <Info label="Warranty expiration">{formatCubexoDate(registration.warrantyExpirationDate)}</Info>
            <Info label="Duration">{registration.warrantyDurationMonths} months</Info>
            <Info label="Effective warranty status">
              <CubexoStatusBadge label={registration.warrantyStatus} />
            </Info>
            <Info label="Stored registration status">
              <CubexoStatusBadge label={registration.registrationStatus} />
            </Info>
            <Info label="Registered at">{formatCubexoDateTime(registration.createdAt)}</Info>
            <Info label="Last updated">{formatCubexoDateTime(registration.updatedAt)}</Info>
            {registration.statusUpdatedAt ? (
              <Info label="Status updated at">{formatCubexoDateTime(registration.statusUpdatedAt)}</Info>
            ) : null}
            {registration.statusReason ? (
              <div className="min-w-0 sm:col-span-2 lg:col-span-3">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Status reason / note
                </dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">{registration.statusReason}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      </div>
    </div>
  );
}

export function CubexoRegistrationDetailDialog({
  registrationId,
  onClose,
}: {
  registrationId: string | null;
  onClose: () => void;
}) {
  const detailQuery = useQuery({
    queryKey: ["cubexo-warranty", "registration", registrationId],
    queryFn: () => cubexoWarrantyService.getRegistration(registrationId as string),
    enabled: Boolean(registrationId),
    retry: false,
  });

  useEffect(() => {
    if (!registrationId) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [registrationId, onClose]);

  if (!registrationId) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center overflow-y-auto bg-black/45 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="CUBEXO warranty registration details"
        className="admin-glass-strong admin-page-enter relative my-auto w-full max-w-4xl overflow-hidden rounded-[28px] text-ink shadow-2xl"
      >
        {detailQuery.isLoading ? (
          <div className="flex items-center gap-3 px-6 py-10 text-sm text-ink-soft">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading registration...
          </div>
        ) : detailQuery.isError ? (
          <div className="space-y-4 p-6">
            <AdminAlert title="Unable to load registration">
              {formatApiError(detailQuery.error, "The server did not answer.")}
            </AdminAlert>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => detailQuery.refetch()}>
                <RefreshCw className="h-4 w-4" /> Retry
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : detailQuery.data ? (
          <RegistrationDetailBody key={detailQuery.data.id} registration={detailQuery.data} onClose={onClose} />
        ) : null}
      </div>
    </div>
  );
}
