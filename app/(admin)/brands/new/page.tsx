"use client";

import { AdminPage } from "@/components/admin-ui";
import { BrandForm } from "@/components/brands/brand-form";
import { PageHeader } from "@/components/page-header";

export default function NewBrandPage() {
  return (
    <AdminPage>
      <PageHeader
        title="New brand"
        description="Add a brand to the storefront. It starts visible, shown in the navbar dropdown, and out of the homepage marquee until you give it a logo."
      />

      <BrandForm />
    </AdminPage>
  );
}
