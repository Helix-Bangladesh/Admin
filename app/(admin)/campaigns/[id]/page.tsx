"use client";

import { useParams } from "next/navigation";
import { AdminAlert, AdminPage } from "@/components/admin-ui";
import { CampaignForm } from "@/components/campaign-form";
import { PageHeader } from "@/components/page-header";
import { useCampaign } from "@/hooks/use-promotions";

export default function EditCampaignPage() {
  const params = useParams<{ id: string }>();
  const { data, isLoading, isError, error } = useCampaign(params.id);

  return (
    <AdminPage>
      <PageHeader title="Edit Campaign" description="Update campaign settings without changing storefront code." />
      {isLoading ? <div className="text-sm text-[#55555b]">Loading campaign...</div> : null}
      {isError ? <AdminAlert tone="danger">{error.message}</AdminAlert> : null}
      {data ? <CampaignForm campaign={data} /> : null}
    </AdminPage>
  );
}
