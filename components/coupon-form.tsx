"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatApiError } from "@/lib/api-errors";
import { Loader2 } from "lucide-react";
import { AdminAlert, AdminField, AdminSelect } from "@/components/admin-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useProducts } from "@/hooks/use-products";
import { promotionService } from "@/services/promotion.service";
import type { Coupon } from "@/lib/types/promotion";

function toLocalDateTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function fromLocalDateTime(value: string) {
  return new Date(value).toISOString();
}

function numberOrUndefined(value: string) {
  if (value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function defaultCoupon(): Partial<Coupon> {
  const start = new Date();
  const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
  return {
    code: "",
    discountType: "percentage",
    discountValue: 10,
    appliesTo: "all",
    productIds: [],
    categories: [],
    startDate: start.toISOString(),
    expiryDate: end.toISOString(),
    isActive: true,
  };
}

export function CouponForm({ coupon }: { coupon?: Coupon }) {
  const router = useRouter();
  const [form, setForm] = useState<Partial<Coupon>>(coupon ?? defaultCoupon());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { data: productsData } = useProducts({ page: 1, limit: 100 });
  const products = useMemo(() => productsData?.products ?? [], [productsData?.products]);
  const categories = useMemo(() => Array.from(new Set(products.map((product) => product.category).filter(Boolean))).sort(), [products]);

  function update(patch: Partial<Coupon>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  async function onSubmit() {
    setError(null);
    setSaving(true);
    try {
      const payload = {
        ...form,
        code: form.code?.trim().toUpperCase(),
        startDate: fromLocalDateTime(toLocalDateTime(form.startDate)),
        expiryDate: fromLocalDateTime(toLocalDateTime(form.expiryDate)),
      };
      if (coupon?.id) {
        await promotionService.updateCoupon(coupon.id, payload);
      } else {
        await promotionService.createCoupon(payload);
      }
      router.push("/coupons");
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to save coupon.");
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {error ? <AdminAlert tone="danger">{error}</AdminAlert> : null}
      <Card>
        <CardHeader><CardTitle>Coupon Details</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <AdminField label="Coupon Code">
            <Input value={form.code ?? ""} onChange={(event) => update({ code: event.target.value.toUpperCase() })} />
          </AdminField>
          <AdminField label="Discount Type">
            <AdminSelect value={form.discountType} onChange={(event) => update({ discountType: event.target.value as Coupon["discountType"] })}>
              <option value="percentage">Percentage</option>
              <option value="fixed">Fixed Amount</option>
            </AdminSelect>
          </AdminField>
          <AdminField label="Discount Value">
            <Input type="number" min={0} value={form.discountValue ?? ""} onChange={(event) => update({ discountValue: Number(event.target.value) })} />
          </AdminField>
          <AdminField label="Minimum Order Value">
            <Input type="number" min={0} value={form.minimumOrderValue ?? ""} onChange={(event) => update({ minimumOrderValue: numberOrUndefined(event.target.value) })} />
          </AdminField>
          <AdminField label="Maximum Discount">
            <Input type="number" min={0} value={form.maximumDiscount ?? ""} onChange={(event) => update({ maximumDiscount: numberOrUndefined(event.target.value) })} />
          </AdminField>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={Boolean(form.isActive)} onChange={(event) => update({ isActive: event.target.checked })} />
            Active
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Eligibility</CardTitle></CardHeader>
        <CardContent className="grid gap-4">
          <AdminField label="Applies To">
            <AdminSelect value={form.appliesTo ?? "all"} onChange={(event) => update({ appliesTo: event.target.value as Coupon["appliesTo"] })}>
              <option value="all">All Products</option>
              <option value="products">Selected Products</option>
              <option value="categories">Selected Categories</option>
            </AdminSelect>
          </AdminField>
          {form.appliesTo === "products" ? (
            <div className="grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-[#e8e8e5] p-3 md:grid-cols-2">
              {products.map((product) => (
                <label key={product.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={(form.productIds ?? []).includes(product.id)}
                    onChange={(event) => {
                      const current = form.productIds ?? [];
                      update({ productIds: event.target.checked ? [...current, product.id] : current.filter((id) => id !== product.id) });
                    }}
                  />
                  <span className="truncate">{product.title ?? product.name}</span>
                </label>
              ))}
            </div>
          ) : null}
          {form.appliesTo === "categories" ? (
            <div className="flex flex-wrap gap-2 rounded-xl border border-[#e8e8e5] p-3">
              {categories.map((category) => (
                <label key={category} className="flex items-center gap-2 rounded-full border border-[#e8e8e5] px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={(form.categories ?? []).includes(category)}
                    onChange={(event) => {
                      const current = form.categories ?? [];
                      update({ categories: event.target.checked ? [...current, category] : current.filter((item) => item !== category) });
                    }}
                  />
                  {category}
                </label>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Schedule and Limits</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <AdminField label="Start Date">
            <Input type="datetime-local" value={toLocalDateTime(form.startDate)} onChange={(event) => update({ startDate: fromLocalDateTime(event.target.value) })} />
          </AdminField>
          <AdminField label="Expiry Date">
            <Input type="datetime-local" value={toLocalDateTime(form.expiryDate)} onChange={(event) => update({ expiryDate: fromLocalDateTime(event.target.value) })} />
          </AdminField>
          <AdminField label="Total Usage Limit">
            <Input type="number" min={1} value={form.totalUsageLimit ?? ""} onChange={(event) => update({ totalUsageLimit: numberOrUndefined(event.target.value) })} />
          </AdminField>
          <AdminField label="Per Customer Usage Limit">
            <Input type="number" min={1} value={form.perCustomerUsageLimit ?? ""} onChange={(event) => update({ perCustomerUsageLimit: numberOrUndefined(event.target.value) })} />
          </AdminField>
        </CardContent>
      </Card>

      <Button type="button" onClick={onSubmit} disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Save Coupon
      </Button>
    </div>
  );
}
