"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Eye, Loader2, RefreshCw } from "lucide-react";
import { AdminAlert, AdminPage } from "@/components/admin-ui";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatApiError } from "@/lib/api-errors";
import { cubexoWarrantyService } from "@/services/cubexo-warranty.service";
import { CubexoRegistrationDetailDialog } from "./registration-detail-dialog";
import { CubexoStatusBadge } from "./cubexo-status-badge";
import { formatCubexoDate, formatCubexoDateTime } from "./utils";

const QUICK_LINKS = [
  {
    href: "/cubexo-warranty/registrations",
    title: "All registrations",
    description: "Search, review, edit and update customer warranty records.",
  },
  {
    href: "/cubexo-warranty/products",
    title: "Warranty products",
    description: "Add products, set warranty duration and control registration availability.",
  },
  {
    href: "/cubexo-warranty/serials",
    title: "Serial number management",
    description: "Add authorized serial numbers individually or import a CSV batch.",
  },
];

export function CubexoWarrantyOverview() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["cubexo-warranty", "overview"],
    queryFn: () => cubexoWarrantyService.overview(),
  });

  return (
    <AdminPage>
      <PageHeader
        title="CUBEXO WARRANTY"
        description="Official warranty service by CUBEXO HITECH. Overview of registrations, warranty coverage, authorized products and serial inventory."
        action={
          <Button asChild variant="outline">
            <Link href="/cubexo-warranty/registrations">
              All registrations <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      {isError ? (
        <AdminAlert title="Unable to load warranty overview">
          {formatApiError(error, "The server did not answer.")}
          <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        </AdminAlert>
      ) : isLoading || !data ? (
        <div className="admin-glass flex items-center gap-3 rounded-[26px] px-5 py-10 text-sm text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading warranty overview...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              title="Total registrations"
              value={String(data.totalRegistrations)}
              detail="All warranty records ever registered"
            />
            <StatCard
              title="Active warranties"
              value={String(data.activeWarranties)}
              detail="Active and not yet expired"
            />
            <StatCard
              title="Expired warranties"
              value={String(data.expiredWarranties)}
              detail="Past the warranty expiration date"
            />
            <StatCard
              title="Pending / under review"
              value={String(data.pendingRegistrations)}
              detail="Awaiting verification or investigation"
            />
            <StatCard
              title="Active products"
              value={String(data.activeProducts)}
              detail={`${data.totalRegisteredProducts} product${data.totalRegisteredProducts === 1 ? "" : "s"} with registered warranties`}
            />
            <StatCard
              title="Available serials"
              value={String(data.availableSerials)}
              detail="Authorized serials ready for registration"
            />
          </div>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Recent registrations</CardTitle>
                <CardDescription>The five latest warranty registrations submitted by customers.</CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/cubexo-warranty/registrations">View all</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              {data.recentRegistrations.length === 0 ? (
                <div className="p-5 sm:p-6">
                  <EmptyState
                    title="No warranty registrations yet"
                    description="Customers can register on the CUBEXO warranty page. Before they can, add a product and its authorized serial numbers."
                  />
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button asChild size="sm">
                      <Link href="/cubexo-warranty/products">Add a product</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/cubexo-warranty/serials">Add serial numbers</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {data.recentRegistrations.map((registration) => (
                    <div
                      key={registration.id}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="break-all font-mono text-xs font-semibold text-ink">
                            {registration.registrationReference}
                          </p>
                          <CubexoStatusBadge label={registration.warrantyStatus} />
                        </div>
                        <p className="mt-2 text-sm font-medium text-ink">
                          {registration.customerName} · {registration.phoneNumber}
                        </p>
                        <p className="mt-1 text-sm text-ink-soft">
                          {registration.productName}
                          {registration.productModel ? ` · ${registration.productModel}` : ""} ·{" "}
                          <span className="break-all font-mono text-xs">{registration.serialNumber}</span>
                        </p>
                        <p className="mt-1 text-xs text-ink-muted">
                          Registered {formatCubexoDateTime(registration.createdAt)} · Expires{" "}
                          {formatCubexoDate(registration.warrantyExpirationDate)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => setSelectedId(registration.id)}
                      >
                        <Eye className="h-4 w-4" /> View
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="admin-glass admin-hover-lift group rounded-[26px] p-5 text-ink transition-colors hover:text-accent-dark"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">{link.title}</p>
              <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </div>
            <p className="mt-2 text-xs leading-5 text-ink-soft">{link.description}</p>
          </Link>
        ))}
      </div>

      <CubexoRegistrationDetailDialog registrationId={selectedId} onClose={() => setSelectedId(null)} />
    </AdminPage>
  );
}
