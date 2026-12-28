"use client";

import { CampaignForm } from "@/components/campaign-form";
import { AdminPage } from "@/components/admin-ui";
import { PageHeader } from "@/components/page-header";

export default function NewCampaignPage() {
  return (
    <AdminPage>
      <PageHeader title="Create Campaign" description="Configure presentation, targeting, discount rules, and schedule." />
      <CampaignForm />
    </AdminPage>
  );
}
