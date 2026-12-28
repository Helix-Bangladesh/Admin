"use client";

import { useParams } from "next/navigation";
import { AdminAlert, AdminPage } from "@/components/admin-ui";
import { CouponForm } from "@/components/coupon-form";
import { PageHeader } from "@/components/page-header";
import { useCoupon } from "@/hooks/use-promotions";

export default function EditCouponPage() {
  const params = useParams<{ id: string }>();
  const { data, isLoading, isError, error } = useCoupon(params.id);

  return (
    <AdminPage>
      <PageHeader title="Edit Coupon" description="Update backend-validated coupon settings." />
      {isLoading ? <div className="text-sm text-[#55555b]">Loading coupon...</div> : null}
      {isError ? <AdminAlert tone="danger">{error.message}</AdminAlert> : null}
      {data ? <CouponForm coupon={data} /> : null}
    </AdminPage>
  );
}
