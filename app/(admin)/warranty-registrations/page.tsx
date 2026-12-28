"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AdminAlert, AdminField, AdminSelect } from "@/components/admin-ui";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { warrantyRegistrationService, type WarrantyStatus } from "@/services/warranty-registration.service";

const STATUS_LABELS: Record<WarrantyStatus, string> = {
  new: "New",
  verified: "Verified",
  rejected: "Rejected",
};

const formatDate = (value: string, withTime = false) =>
  new Date(value).toLocaleString("en-GB", withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });

export default function WarrantyRegistrationsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<WarrantyStatus | "all">("all");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["warranty-registrations", status, page],
    queryFn: () => warrantyRegistrationService.list(status, page),
    placeholderData: keepPreviousData,
  });

  const update = useMutation({
    mutationFn: ({ id, next }: { id: string; next: WarrantyStatus }) =>
      warrantyRegistrationService.updateStatus(id, next),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["warranty-registrations"] }),
  });

  const items = data?.items ?? [];
  const totalPages = Math.max(data?.totalPages ?? 1, 1);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Warranty Registrations"
        description="Products customers registered on the website. Check the purchase date when a warranty claim comes in."
      />

      <div className="max-w-xs">
        <AdminField label="Status">
          <AdminSelect
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as WarrantyStatus | "all");
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </AdminSelect>
        </AdminField>
      </div>

      {update.isError ? <AdminAlert title="The status was not changed">Please try again.</AdminAlert> : null}

      {isError ? (
        <AdminAlert title="Unable to load registrations">
          The server did not answer.
          <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>Retry</Button>
        </AdminAlert>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : items.length === 0 ? (
        <EmptyState title="No registrations" description="New warranty registrations will appear here." />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_180px] md:p-5">
                <div className="min-w-0 space-y-1 text-sm">
                  <p className="break-words text-base font-semibold">
                    {item.product}
                    {item.modelNumber ? ` · ${item.modelNumber}` : ""}
                  </p>
                  <p className="break-words text-muted-foreground">
                    Bought {formatDate(item.purchaseDate)} · {item.place}
                  </p>
                  <p className="break-words">
                    {item.name}
                    {" · "}
                    <a href={`tel:${item.mobile}`} className="underline">{item.mobile}</a>
                    {item.email ? (
                      <>
                        {" · "}
                        <a href={`mailto:${encodeURIComponent(item.email)}`} className="underline">{item.email}</a>
                      </>
                    ) : null}
                  </p>
                  {item.recommendScore || item.marketingConsent ? (
                    <p className="text-muted-foreground">
                      {item.recommendScore ? `Would recommend: ${item.recommendScore}/10` : null}
                      {item.recommendScore && item.marketingConsent ? " · " : null}
                      {item.marketingConsent ? "OK to send offers" : null}
                    </p>
                  ) : null}
                  <p className="pt-1 text-xs text-muted-foreground">Registered {formatDate(item.createdAt, true)}</p>
                </div>
                <AdminField label="Status">
                  <AdminSelect
                    value={item.status}
                    disabled={update.isPending}
                    onChange={(event) => update.mutate({ id: item.id, next: event.target.value as WarrantyStatus })}
                  >
                    {Object.entries(STATUS_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </AdminSelect>
                </AdminField>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3 text-sm">
          <Button variant="outline" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>Page {page} of {totalPages}</span>
          <Button variant="outline" type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}
    </div>
  );
}
