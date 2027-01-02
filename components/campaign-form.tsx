"use client";

/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatApiError } from "@/lib/api-errors";
import { Loader2, Upload } from "lucide-react";
import { AdminAlert, AdminField, AdminSelect } from "@/components/admin-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useProducts } from "@/hooks/use-products";
import { useCoupons } from "@/hooks/use-promotions";
import { uploadMediaImage } from "@/services/media.service";
import { promotionService } from "@/services/promotion.service";
import type { Campaign, CampaignType, PopupActionType } from "@/lib/types/promotion";

const campaignTypeLabels: Record<CampaignType, string> = {
  automatic_discount: "Automatic Discount",
  coupon_discount: "Coupon Discount",
  announcement: "Promotion / Announcement",
  free_delivery: "Free Delivery",
  free_gift: "Free Gift",
};

function toLocalDateTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function fromLocalDateTime(value: string) {
  return new Date(value).toISOString();
}

function defaultCampaign(): Partial<Campaign> {
  const start = new Date();
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    name: "",
    internalDescription: "",
    campaignType: "automatic_discount",
    status: "draft",
    priority: 0,
    floatingTab: { enabled: true, title: "LAUNCH OFFER", subtitle: "UP TO 20% OFF" },
    popup: { enabled: true, actionType: "link", ctaLabel: "Shop Now", ctaUrl: "/shop" },
    discount: { type: "percentage", value: 20 },
    eligibility: { appliesTo: "all", productIds: [], categories: [] },
    usageLimits: {},
    schedule: { startDate: start.toISOString(), endDate: end.toISOString() },
  };
}

function numberOrUndefined(value: string) {
  if (value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function CampaignForm({ campaign }: { campaign?: Campaign }) {
  const router = useRouter();
  const [form, setForm] = useState<Partial<Campaign>>(campaign ?? defaultCampaign());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { data: productsData } = useProducts({ page: 1, limit: 100 });
  const { data: couponsData } = useCoupons({ page: 1, limit: 100 });

  const products = useMemo(() => productsData?.products ?? [], [productsData?.products]);
  const categories = useMemo(
    () => Array.from(new Set(products.map((product) => product.category).filter(Boolean))).sort(),
    [products],
  );
  const showDiscount = form.campaignType === "automatic_discount" || form.campaignType === "free_delivery";
  const showUsage = form.campaignType === "automatic_discount" || form.campaignType === "coupon_discount";
  const actionType = form.popup?.actionType ?? "none";
  const showLink = actionType === "link" || actionType === "coupon_link";
  const showCoupon = actionType === "coupon" || actionType === "coupon_link";

  function update(patch: Partial<Campaign>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  async function onUpload(file?: File) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadMediaImage(file, "campaign");
      update({
        popup: {
          ...(form.popup ?? { enabled: true, actionType: "none" }),
          posterUrl: uploaded.url ?? "",
          posterFileId: uploaded.fileId ?? "",
        },
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Poster upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit() {
    setError(null);
    setSaving(true);
    try {
      const payload: Partial<Campaign> = {
        ...form,
        discount: showDiscount ? form.discount : undefined,
        usageLimits: showUsage ? form.usageLimits : undefined,
        schedule: {
          startDate: fromLocalDateTime(toLocalDateTime(form.schedule?.startDate)),
          endDate: fromLocalDateTime(toLocalDateTime(form.schedule?.endDate)),
        },
      };
      if (campaign?.id) {
        await promotionService.updateCampaign(campaign.id, payload);
      } else {
        await promotionService.createCampaign(payload);
      }
      router.push("/campaigns");
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to save campaign.");
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-5">
        {error ? <AdminAlert tone="danger">{error}</AdminAlert> : null}

        <Card>
          <CardHeader><CardTitle>Basic Information</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <AdminField label="Campaign Name">
              <Input value={form.name ?? ""} onChange={(event) => update({ name: event.target.value })} />
            </AdminField>
            <AdminField label="Campaign Type">
              <AdminSelect
                value={form.campaignType}
                onChange={(event) => update({ campaignType: event.target.value as CampaignType })}
              >
                {Object.entries(campaignTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </AdminSelect>
            </AdminField>
            <AdminField label="Status">
              <AdminSelect value={form.status} onChange={(event) => update({ status: event.target.value as Campaign["status"] })}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="paused">Paused</option>
              </AdminSelect>
            </AdminField>
            <AdminField label="Priority">
              <Input type="number" min={0} value={form.priority ?? 0} onChange={(event) => update({ priority: Number(event.target.value) })} />
            </AdminField>
            <AdminField label="Internal Description" className="md:col-span-2">
              <Input value={form.internalDescription ?? ""} onChange={(event) => update({ internalDescription: event.target.value })} />
            </AdminField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Floating Promo Tab</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={Boolean(form.floatingTab?.enabled)} onChange={(event) => update({ floatingTab: { ...(form.floatingTab ?? { title: "" }), enabled: event.target.checked } })} />
              Show Floating Tab
            </label>
            <AdminField label="Tab Title">
              <Input value={form.floatingTab?.title ?? ""} onChange={(event) => update({ floatingTab: { ...(form.floatingTab ?? { enabled: true }), title: event.target.value } })} />
            </AdminField>
            <AdminField label="Tab Subtitle">
              <Input value={form.floatingTab?.subtitle ?? ""} onChange={(event) => update({ floatingTab: { ...(form.floatingTab ?? { enabled: true, title: "" }), subtitle: event.target.value } })} />
            </AdminField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Popup Creative</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={Boolean(form.popup?.enabled)} onChange={(event) => update({ popup: { ...(form.popup ?? { actionType: "none" }), enabled: event.target.checked } })} />
              Show Popup
            </label>
            <AdminField label="Campaign Poster">
              <div className="flex min-w-0 items-center gap-3">
                {/*
                  Narrowed from `image/*` to the formats the API actually accepts
                  (P1.2). The backend refuses anything else by magic bytes, so a
                  wider filter only produced a failed upload after the fact.
                  NOTE: unlike the product/combo pickers, this one does NOT run
                  `optimizeImageFile` — poster quality/size behaviour is unchanged
                  here by decision; routing it through the optimizer is deferred.
                */}
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="min-w-0 flex-1"
                  onChange={(event) => onUpload(event.target.files?.[0])}
                />
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 text-ink-soft" />}
              </div>
              <p className="mt-2 text-xs text-ink-soft">Recommended: 1080 x 1350, 4:5 ratio. JPEG, PNG, WebP or AVIF.</p>
            </AdminField>
            <AdminField label="Poster Alt Text" className="md:col-span-2">
              <Input value={form.popup?.posterAlt ?? ""} onChange={(event) => update({ popup: { ...(form.popup ?? { enabled: true, actionType: "none" }), posterAlt: event.target.value } })} />
            </AdminField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Popup Action</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <AdminField label="Action Type">
              <AdminSelect value={actionType} onChange={(event) => update({ popup: { ...(form.popup ?? { enabled: true }), actionType: event.target.value as PopupActionType } })}>
                <option value="none">No Action</option>
                <option value="link">Link</option>
                <option value="coupon">Coupon</option>
                <option value="coupon_link">Coupon + Link</option>
              </AdminSelect>
            </AdminField>
            {showLink ? (
              <>
                <AdminField label="CTA Label">
                  <Input value={form.popup?.ctaLabel ?? ""} onChange={(event) => update({ popup: { ...(form.popup ?? { enabled: true, actionType }), ctaLabel: event.target.value } })} />
                </AdminField>
                <AdminField label="CTA Link">
                  <Input value={form.popup?.ctaUrl ?? ""} onChange={(event) => update({ popup: { ...(form.popup ?? { enabled: true, actionType }), ctaUrl: event.target.value } })} />
                </AdminField>
              </>
            ) : null}
            {showCoupon ? (
              <AdminField label="Coupon">
                <AdminSelect value={form.popup?.couponId ?? ""} onChange={(event) => update({ popup: { ...(form.popup ?? { enabled: true, actionType }), couponId: event.target.value } })}>
                  <option value="">Select coupon</option>
                  {(couponsData?.coupons ?? []).map((coupon) => <option key={coupon.id} value={coupon.id}>{coupon.code}</option>)}
                </AdminSelect>
              </AdminField>
            ) : null}
          </CardContent>
        </Card>

        {showDiscount ? (
          <Card>
            <CardHeader><CardTitle>Discount Rules</CardTitle></CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <AdminField label="Discount Type">
                <AdminSelect value={form.discount?.type ?? "percentage"} onChange={(event) => update({ discount: { ...(form.discount ?? { value: 0 }), type: event.target.value as "percentage" | "fixed" } })}>
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed Amount</option>
                </AdminSelect>
              </AdminField>
              <AdminField label="Discount Value">
                <Input type="number" min={0} value={form.discount?.value ?? ""} onChange={(event) => update({ discount: { ...(form.discount ?? { type: "percentage" }), value: Number(event.target.value) } })} />
              </AdminField>
              <AdminField label="Minimum Order Value">
                <Input type="number" min={0} value={form.discount?.minimumOrderValue ?? ""} onChange={(event) => update({ discount: { ...(form.discount ?? { type: "percentage", value: 0 }), minimumOrderValue: numberOrUndefined(event.target.value) } })} />
              </AdminField>
              <AdminField label="Maximum Discount Cap">
                <Input type="number" min={0} value={form.discount?.maximumDiscount ?? ""} onChange={(event) => update({ discount: { ...(form.discount ?? { type: "percentage", value: 0 }), maximumDiscount: numberOrUndefined(event.target.value) } })} />
              </AdminField>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader><CardTitle>Eligibility</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <AdminField label="Applies To">
              <AdminSelect value={form.eligibility?.appliesTo ?? "all"} onChange={(event) => update({ eligibility: { ...(form.eligibility ?? {}), appliesTo: event.target.value as Campaign["eligibility"]["appliesTo"] } })}>
                <option value="all">All Products</option>
                <option value="products">Selected Products</option>
                <option value="categories">Selected Categories</option>
              </AdminSelect>
            </AdminField>
            {form.eligibility?.appliesTo === "products" ? (
              <div className="grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-line p-3 md:grid-cols-2">
                {products.map((product) => (
                  <label key={product.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={(form.eligibility?.productIds ?? []).includes(product.id)}
                      onChange={(event) => {
                        const current = form.eligibility?.productIds ?? [];
                        update({ eligibility: { ...(form.eligibility ?? { appliesTo: "products" }), productIds: event.target.checked ? [...current, product.id] : current.filter((id) => id !== product.id) } });
                      }}
                    />
                    <span className="truncate">{product.title ?? product.name}</span>
                  </label>
                ))}
              </div>
            ) : null}
            {form.eligibility?.appliesTo === "categories" ? (
              <div className="flex flex-wrap gap-2 rounded-xl border border-line p-3">
                {categories.map((category) => (
                  <label key={category} className="flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      checked={(form.eligibility?.categories ?? []).includes(category)}
                      onChange={(event) => {
                        const current = form.eligibility?.categories ?? [];
                        update({ eligibility: { ...(form.eligibility ?? { appliesTo: "categories" }), categories: event.target.checked ? [...current, category] : current.filter((item) => item !== category) } });
                      }}
                    />
                    {category}
                  </label>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {showUsage ? (
          <Card>
            <CardHeader><CardTitle>Usage Limits</CardTitle></CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <AdminField label="Total Usage Limit">
                <Input type="number" min={1} value={form.usageLimits?.totalUsageLimit ?? ""} onChange={(event) => update({ usageLimits: { ...(form.usageLimits ?? {}), totalUsageLimit: numberOrUndefined(event.target.value) } })} />
                <p className="text-xs text-ink-soft">Leave empty for unlimited uses.</p>
              </AdminField>
              <AdminField label="Per Customer Usage Limit">
                <Input type="number" min={1} value={form.usageLimits?.perCustomerUsageLimit ?? ""} onChange={(event) => update({ usageLimits: { ...(form.usageLimits ?? {}), perCustomerUsageLimit: numberOrUndefined(event.target.value) } })} />
                <p className="text-xs text-ink-soft">Leave empty to allow repeat use.</p>
              </AdminField>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader><CardTitle>Schedule</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <AdminField label="Start Date and Time">
              <Input type="datetime-local" value={toLocalDateTime(form.schedule?.startDate)} onChange={(event) => update({ schedule: { ...(form.schedule ?? { endDate: "" }), startDate: fromLocalDateTime(event.target.value) } })} />
            </AdminField>
            <AdminField label="End Date and Time">
              <Input type="datetime-local" value={toLocalDateTime(form.schedule?.endDate)} onChange={(event) => update({ schedule: { ...(form.schedule ?? { startDate: "" }), endDate: fromLocalDateTime(event.target.value) } })} />
            </AdminField>
          </CardContent>
        </Card>

        <Button type="button" onClick={onSubmit} disabled={saving || uploading}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save Campaign
        </Button>
      </div>

      <Card className="h-fit">
        <CardHeader><CardTitle>Campaign Preview</CardTitle></CardHeader>
        <CardContent>
          <div className="relative min-h-[520px] overflow-hidden rounded-xl border border-line bg-surface-warm p-4">
            <div className="absolute right-0 top-20 rounded-l-[16px] border border-r-0 border-accent-soft bg-surface-bright px-3 py-5 text-center text-[11px] font-black uppercase text-ink shadow-sm backdrop-blur-xl">
              <span className="[writing-mode:vertical-rl]">{form.floatingTab?.title || "PROMO"}</span>
            </div>
            <div className="admin-glass-thin mx-auto mt-8 w-full max-w-[260px] rounded-[18px] p-4 text-center">
              {form.popup?.posterUrl ? (
                <img src={form.popup.posterUrl} alt={form.popup.posterAlt ?? ""} className="aspect-[4/5] w-full rounded-md object-cover" />
              ) : (
                <div className="flex aspect-[4/5] items-center justify-center rounded-md bg-accent-soft text-sm text-ink-soft">Poster</div>
              )}
              <p className="mt-4 text-xs font-black uppercase tracking-[0.18em] text-accent-dark">{form.floatingTab?.title}</p>
              <p className="mt-1 text-lg font-semibold">{form.floatingTab?.subtitle}</p>
              {showCoupon ? <div className="mt-3 rounded-md border border-dashed border-primary px-3 py-2 text-sm font-bold">{(couponsData?.coupons ?? []).find((coupon) => coupon.id === form.popup?.couponId)?.code ?? "COUPON"}</div> : null}
              {showLink ? <Button className="mt-3 w-full" type="button">{form.popup?.ctaLabel || "Shop Now"}</Button> : null}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
