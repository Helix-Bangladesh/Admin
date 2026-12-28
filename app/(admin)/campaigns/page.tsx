"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PencilLine, Plus, Search, Trash2 } from "lucide-react";
import {
  AdminField,
  AdminFilterBar,
  AdminMobileList,
  AdminMobileRow,
  AdminPage,
  AdminPagination,
  AdminSelect,
  AdminTableShell,
} from "@/components/admin-ui";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCampaigns } from "@/hooks/use-promotions";
import { promotionService } from "@/services/promotion.service";
import type { Campaign } from "@/lib/types/promotion";

const PAGE_SIZE = 10;

const typeLabels = {
  automatic_discount: "Automatic",
  coupon_discount: "Coupon",
  announcement: "Announcement",
  free_delivery: "Free Delivery",
  free_gift: "Free Gift",
} as const;

function formatDate(value?: string) {
  return value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "-";
}

function formatOffer(campaign: Campaign) {
  if (campaign.campaignType === "announcement" || campaign.campaignType === "free_gift") return campaign.floatingTab?.subtitle || "-";
  if (campaign.campaignType === "coupon_discount") return campaign.popup?.couponId ? "Coupon" : "-";
  if (!campaign.discount) return "-";
  const unit = campaign.discount.type === "percentage" ? "%" : " BDT";
  return campaign.discount.type === "percentage" ? `${campaign.discount.value}${unit}` : `BDT ${campaign.discount.value}`;
}

function displayMode(campaign: Campaign) {
  const tab = campaign.floatingTab?.enabled;
  const popup = campaign.popup?.enabled;
  if (tab && popup) return "Tab + Popup";
  if (tab) return "Tab";
  if (popup) return "Popup";
  return "-";
}

export default function CampaignsPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [runtimeStatus, setRuntimeStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<Campaign | null>(null);
  const filters = useMemo(() => ({ search, type, status, runtimeStatus, sort: "newest" as const, page, limit: PAGE_SIZE }), [search, type, status, runtimeStatus, page]);
  const { data, isLoading } = useCampaigns(filters);
  const deleteMutation = useMutation({
    mutationFn: (id: string) => promotionService.deleteCampaign(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-campaigns"] }),
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const campaigns = data?.campaigns ?? [];
  const totalPages = Math.max(data?.totalPages ?? 1, 1);

  return (
    <AdminPage>
      <PageHeader
        title="Campaigns"
        description="Create, schedule, publish, pause, and manage customer-facing promotions."
        action={<Button asChild><Link href="/campaigns/new"><Plus className="h-4 w-4" />Create Campaign</Link></Button>}
      />
      <AdminFilterBar>
        <AdminField label="Search" className="xl:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#55555b]" />
            <Input className="pl-9" value={searchInput} onChange={(event) => { setSearchInput(event.target.value); setPage(1); }} placeholder="Search campaigns..." />
          </div>
        </AdminField>
        <AdminField label="Type">
          <AdminSelect value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}>
            <option value="">All types</option>
            {Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </AdminSelect>
        </AdminField>
        <AdminField label="Status">
          <AdminSelect value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="paused">Paused</option>
          </AdminSelect>
        </AdminField>
        <AdminField label="Runtime">
          <AdminSelect value={runtimeStatus} onChange={(event) => { setRuntimeStatus(event.target.value); setPage(1); }}>
            <option value="">Any runtime</option>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="ended">Ended</option>
            <option value="draft">Draft</option>
            <option value="paused">Paused</option>
          </AdminSelect>
        </AdminField>
      </AdminFilterBar>
      <Card>
        <CardHeader><CardTitle>Campaign List</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? <div className="text-sm text-[#55555b]">Loading campaigns...</div> : campaigns.length === 0 ? (
            <EmptyState title="No campaigns found" description="Create a campaign to show a promotional tab or popup." />
          ) : (
            <>
              <AdminTableShell className="hidden md:block">
                <Table className="min-w-[700px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campaign</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Offer</TableHead>
                      <TableHead>Validity</TableHead>
                      <TableHead>Runtime Status</TableHead>
                      <TableHead>Display</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campaigns.map((campaign) => (
                      <TableRow key={campaign.id}>
                        <TableCell className="font-semibold">{campaign.name}</TableCell>
                        <TableCell>{typeLabels[campaign.campaignType]}</TableCell>
                        <TableCell>{formatOffer(campaign)}</TableCell>
                        <TableCell>{formatDate(campaign.schedule?.startDate)} - {formatDate(campaign.schedule?.endDate)}</TableCell>
                        <TableCell><StatusBadge label={campaign.runtimeStatus ?? campaign.status} /></TableCell>
                        <TableCell>{displayMode(campaign)}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm" asChild><Link href={`/campaigns/${campaign.id}`}><PencilLine className="h-4 w-4" />Edit</Link></Button>
                            <Button variant="outline" size="sm" type="button" onClick={() => setPendingDelete(campaign)}><Trash2 className="h-4 w-4" />Delete</Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </AdminTableShell>
              <AdminMobileList>
                {campaigns.map((campaign) => (
                  <AdminMobileRow key={campaign.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[#0b0b0c]">{campaign.name}</div>
                        <div className="mt-1 text-sm text-[#55555b]">{formatOffer(campaign)}</div>
                      </div>
                      <StatusBadge label={campaign.runtimeStatus ?? campaign.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-[#55555b]">
                      <div>Type: {typeLabels[campaign.campaignType]}</div>
                      <div>Display: {displayMode(campaign)}</div>
                      <div className="col-span-2">
                        {formatDate(campaign.schedule?.startDate)} - {formatDate(campaign.schedule?.endDate)}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" asChild><Link href={`/campaigns/${campaign.id}`}><PencilLine className="h-4 w-4" />Edit</Link></Button>
                      <Button variant="outline" size="sm" type="button" onClick={() => setPendingDelete(campaign)}><Trash2 className="h-4 w-4" />Delete</Button>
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
        title="Delete campaign?"
        description={pendingDelete ? `This will permanently delete ${pendingDelete.name}.` : "This will permanently delete the selected campaign."}
        confirmLabel="Delete Campaign"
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
