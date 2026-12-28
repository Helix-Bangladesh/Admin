"use client";

import { AdminPage } from "@/components/admin-ui";
import { CouponForm } from "@/components/coupon-form";
import { PageHeader } from "@/components/page-header";

export default function NewCouponPage() {
  return (
    <AdminPage>
      <PageHeader title="Create Coupon" description="Configure coupon rules, eligibility, schedule, and limits." />
      <CouponForm />
    </AdminPage>
  );
}
