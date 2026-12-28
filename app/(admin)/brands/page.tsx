"use client";

import { BrandTable, NewBrandButton } from "@/components/brands/brand-table";
import { AdminPage } from "@/components/admin-ui";
import { PageHeader } from "@/components/page-header";

export default function BrandsPage() {
  return (
    <AdminPage>
      <PageHeader
        title="Brands"
        description="The brands the storefront shows. Visibility, the navbar dropdown and the homepage logo marquee are all driven from here — a brand with no logo is skipped by the marquee automatically."
        action={<NewBrandButton />}
      />

      <BrandTable />
    </AdminPage>
  );
}
