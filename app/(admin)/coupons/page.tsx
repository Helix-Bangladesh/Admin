"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PencilLine, Plus, Search, Trash2 } from "lucide-react";
import { AdminField, AdminFilterBar, AdminMobileList, AdminMobileRow, AdminPage, AdminPagination, AdminSelect, AdminTableShell } from "@/components/admin-ui";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCoupons } from "@/hooks/use-promotions";
import { promotionService } from "@/services/promotion.service";
import type { Coupon } from "@/lib/types/promotion";

const PAGE_SIZE = 10;

function formatDate(value?: string) {
  return value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "-";
}

function offer(coupon: Coupon) {
  return coupon.discountType === "percentage" ? `${coupon.discountValue}%` : `BDT ${coupon.discountValue}`;
}

export default function CouponsPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<Coupon | null>(null);
  const filters = useMemo(() => ({ search, active, page, limit: PAGE_SIZE }), [search, active, page]);
  const { data, isLoading } = useCoupons(filters);
  const deleteMutation = useMutation({
    mutationFn: (id: string) => promotionService.deleteCoupon(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-coupons"] }),
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const coupons = data?.coupons ?? [];
  const totalPages = Math.max(data?.totalPages ?? 1, 1);

  return (
    <AdminPage>
      <PageHeader
        title="Coupons"
        description="Manage backend-validated coupon codes and usage limits."
        action={<Button asChild><Link href="/coupons/new"><Plus className="h-4 w-4" />Create Coupon</Link></Button>}
      />
      <AdminFilterBar>
        <AdminField label="Search" className="xl:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#55555b]" />
            <Input className="pl-9" value={searchInput} onChange={(event) => { setSearchInput(event.target.value); setPage(1); }} placeholder="Search coupon code..." />
          </div>
        </AdminField>
        <AdminField label="Status">
          <AdminSelect value={active} onChange={(event) => { setActive(event.target.value); setPage(1); }}>
            <option value="">All coupons</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </AdminSelect>
        </AdminField>
      </AdminFilterBar>
      <Card>
        <CardHeader><CardTitle>Coupon List</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? <div className="text-sm text-[#55555b]">Loading coupons...</div> : coupons.length === 0 ? (
            <EmptyState title="No coupons found" description="Create a coupon for coupon campaigns or checkout discounts." />
          ) : (
            <>
              <AdminTableShell className="hidden md:block">
                <Table className="min-w-[700px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Offer</TableHead>
                      <TableHead>Minimum Spend</TableHead>
                      <TableHead>Usage</TableHead>
                      <TableHead>Validity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {coupons.map((coupon) => (
                      <TableRow key={coupon.id}>
                        <TableCell className="font-semibold">{coupon.code}</TableCell>
                        <TableCell>{offer(coupon)}</TableCell>
                        <TableCell>{coupon.minimumOrderValue ? `BDT ${coupon.minimumOrderValue}` : "None"}</TableCell>
                        <TableCell>{coupon.usageCount}{coupon.totalUsageLimit ? ` / ${coupon.totalUsageLimit}` : ""}</TableCell>
                        <TableCell>{formatDate(coupon.startDate)} - {formatDate(coupon.expiryDate)}</TableCell>
                        <TableCell><StatusBadge label={coupon.isActive ? "Active" : "Inactive"} /></TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm" asChild><Link href={`/coupons/${coupon.id}`}><PencilLine className="h-4 w-4" />Edit</Link></Button>
                            <Button variant="outline" size="sm" type="button" onClick={() => setPendingDelete(coupon)}><Trash2 className="h-4 w-4" />Delete</Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </AdminTableShell>
              <AdminMobileList>
                {coupons.map((coupon) => (
                  <AdminMobileRow key={coupon.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[#0b0b0c]">{coupon.code}</div>
                        <div className="mt-1 text-sm text-[#55555b]">{offer(coupon)}</div>
                      </div>
                      <StatusBadge label={coupon.isActive ? "Active" : "Inactive"} />
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-[#55555b]">
                      <div>
                        Minimum: {coupon.minimumOrderValue ? `BDT ${coupon.minimumOrderValue}` : "None"}
                      </div>
                      <div>
                        Used: {coupon.usageCount}{coupon.totalUsageLimit ? ` / ${coupon.totalUsageLimit}` : ""}
                      </div>
                      <div className="col-span-2">
                        {formatDate(coupon.startDate)} - {formatDate(coupon.expiryDate)}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" asChild><Link href={`/coupons/${coupon.id}`}><PencilLine className="h-4 w-4" />Edit</Link></Button>
                      <Button variant="outline" size="sm" type="button" onClick={() => setPendingDelete(coupon)}><Trash2 className="h-4 w-4" />Delete</Button>
                    </div>
                  </AdminMobileRow>
                ))}
              </AdminMobileList>
              <AdminPagination page={page} totalPages={totalPages} onPrevious={() => setPage((current) => Math.max(current - 1, 1))} onNext={() => setPage((current) => Math.min(current + 1, totalPages))} />
            </>
          )}
        </CardContent>
      </Card>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete coupon?"
        description={pendingDelete ? `This will permanently delete ${pendingDelete.code}.` : "This will permanently delete the selected coupon."}
        confirmLabel="Delete Coupon"
        confirmVariant="destructive"
        loadingLabel="Deleting..."
        isLoading={deleteMutation.isPending}
        onConfirm={async () => {
          if (pendingDelete) {
            await deleteMutation.mutateAsync(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </AdminPage>
  );
}
