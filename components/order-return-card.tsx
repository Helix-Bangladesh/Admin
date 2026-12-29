"use client";

import { useState } from "react";
import { formatApiError } from "@/lib/api-errors";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useUpdateOrderReturn } from "@/hooks/use-orders";
import type { Order, OrderReturnActionPayload, ReturnResolution } from "@/lib/types/order";

function formatDate(value?: string) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function label(value?: string) {
  if (!value) return "—";
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function OrderReturnCard({ order }: { order: Order }) {
  const mutation = useUpdateOrderReturn(order.id);
  const request = order.returnRequest;
  const status = order.orderStatus;
  const [resolution, setResolution] = useState<ReturnResolution>(request?.resolution ?? "refund");
  const [note, setNote] = useState("");
  const [refundReference, setRefundReference] = useState("");
  const [replacementTracking, setReplacementTracking] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canReview = Boolean(request && request.status === "requested" && status === "return_requested");
  const canReject = Boolean(
    request &&
      (request.status === "requested" || request.status === "approved") &&
      (status === "return_requested" || status === "return_approved"),
  );
  const canReceive = Boolean(request && request.status === "approved" && status === "return_approved");
  const canComplete = Boolean(request && request.status === "received" && status === "returned");

  async function run(action: OrderReturnActionPayload["action"], extra: Partial<OrderReturnActionPayload> = {}) {
    setMessage(null);
    setError(null);

    try {
      await mutation.mutateAsync({
        action,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...extra,
      });
      setMessage("Return request updated successfully.");
      setNote("");
    } catch (requestError) {
      setError(formatApiError(requestError, "Unable to update this return request."));
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>Return &amp; Refund</CardTitle>
          {request ? <Badge variant="outline">{label(request.status)}</Badge> : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!request ? (
          <p className="text-sm leading-6 text-muted-foreground">
            {status === "delivered"
              ? "No return request has been submitted. A customer can request a return or replacement from Track Order using the order number and phone."
              : "Return requests become available after an order is delivered."}
          </p>
        ) : (
          <>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Reason</dt>
                <dd className="mt-1 font-medium">{request.reason}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Requested resolution</dt>
                <dd className="mt-1 font-medium">{label(request.resolution)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Requested at</dt>
                <dd className="mt-1 font-medium">{formatDate(request.requestedAt)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Source</dt>
                <dd className="mt-1 font-medium">{label(request.source)}</dd>
              </div>
              {request.details ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Customer details</dt>
                  <dd className="mt-1 leading-6">{request.details}</dd>
                </div>
              ) : null}
              {request.reviewedAt ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Reviewed at</dt>
                  <dd className="mt-1 font-medium">{formatDate(request.reviewedAt)}</dd>
                </div>
              ) : null}
              {request.stockRestoredLines !== undefined ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Stock restored</dt>
                  <dd className="mt-1 font-medium">{request.stockRestoredLines} line(s)</dd>
                </div>
              ) : null}
              {request.refundAmount !== undefined ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Refund amount</dt>
                  <dd className="mt-1 font-medium">BDT {request.refundAmount.toLocaleString("en-US")}</dd>
                </div>
              ) : null}
              {request.refundReference ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Refund reference</dt>
                  <dd className="mt-1 break-words font-medium">{request.refundReference}</dd>
                </div>
              ) : null}
              {request.replacementTrackingNumber ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Replacement tracking</dt>
                  <dd className="mt-1 break-words font-medium">{request.replacementTrackingNumber}</dd>
                </div>
              ) : null}
              {request.reviewNote ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Review note</dt>
                  <dd className="mt-1 leading-6">{request.reviewNote}</dd>
                </div>
              ) : null}
            </dl>

            {canReview || canReceive || canComplete || canReject ? (
              <div className="space-y-3 border-t border-line pt-4">
                {canReview ? (
                  <div className="space-y-2">
                    <label htmlFor="return-resolution">Approved resolution</label>
                    <select
                      id="return-resolution"
                      value={resolution}
                      onChange={(event) => setResolution(event.target.value as ReturnResolution)}
                      disabled={mutation.isPending}
                      className="admin-field h-11 w-full rounded-xl px-3 text-sm"
                    >
                      <option value="refund">Refund</option>
                      <option value="replacement">Replacement</option>
                    </select>
                  </div>
                ) : null}

                {canComplete ? (
                  <div className="rounded-xl bg-surface-soft p-3 text-xs leading-5 text-muted-foreground">
                    Returned stock has been restored. Completing a refund marks the payment refunded. A replacement
                    deducts a fresh unit from stock and completes the order back as Delivered.
                  </div>
                ) : null}

                {canComplete && request?.resolution === "refund" ? (
                  <div className="space-y-2">
                    <label htmlFor="refund-reference">Refund reference (optional)</label>
                    <Input
                      id="refund-reference"
                      value={refundReference}
                      onChange={(event) => setRefundReference(event.target.value)}
                      placeholder="bKash / bank transaction reference"
                      disabled={mutation.isPending}
                    />
                  </div>
                ) : null}

                {canComplete && request?.resolution === "replacement" ? (
                  <div className="space-y-2">
                    <label htmlFor="replacement-tracking">Replacement tracking (optional)</label>
                    <Input
                      id="replacement-tracking"
                      value={replacementTracking}
                      onChange={(event) => setReplacementTracking(event.target.value)}
                      placeholder="Courier tracking number"
                      disabled={mutation.isPending}
                    />
                  </div>
                ) : null}

                {(canReview || canReject || canReceive || canComplete) ? (
                  <div className="space-y-2">
                    <label htmlFor="return-note">Note (optional)</label>
                    <Input
                      id="return-note"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Decision or inspection note"
                      disabled={mutation.isPending}
                    />
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {canReview ? (
                    <Button
                      type="button"
                      onClick={() => void run("approve", { resolution })}
                      disabled={mutation.isPending}
                    >
                      {mutation.isPending ? "Saving..." : "Approve return"}
                    </Button>
                  ) : null}
                  {canReceive ? (
                    <Button type="button" onClick={() => void run("receive")} disabled={mutation.isPending}>
                      {mutation.isPending ? "Saving..." : "Mark returned & restock"}
                    </Button>
                  ) : null}
                  {canComplete && request?.resolution === "refund" ? (
                    <Button type="button" onClick={() => void run("refund", refundReference.trim() ? { refundReference: refundReference.trim() } : {})} disabled={mutation.isPending}>
                      {mutation.isPending ? "Saving..." : "Complete refund"}
                    </Button>
                  ) : null}
                  {canComplete && request?.resolution === "replacement" ? (
                    <Button type="button" onClick={() => void run("replace", replacementTracking.trim() ? { replacementTrackingNumber: replacementTracking.trim() } : {})} disabled={mutation.isPending}>
                      {mutation.isPending ? "Saving..." : "Dispatch replacement"}
                    </Button>
                  ) : null}
                  {canReject ? (
                    <Button type="button" variant="outline" onClick={() => void run("reject")} disabled={mutation.isPending}>
                      Reject return
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}

        {message ? (
          <div className="rounded-2xl border border-success-border bg-success-soft px-4 py-3 text-sm text-success">{message}</div>
        ) : null}
        {error ? (
          <div className="rounded-2xl border border-warning-border bg-surface-soft px-4 py-3 text-sm text-warning">{error}</div>
        ) : null}
      </CardContent>
    </Card>
  );
}
