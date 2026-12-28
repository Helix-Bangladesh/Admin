"use client";

import { useMemo, useState } from "react";
import { Loader2, RefreshCw, Save } from "lucide-react";
import { AdminAlert, AdminField, AdminPage } from "@/components/admin-ui";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useInventorySettings, useUpdateInventorySettings } from "@/hooks/use-inventory";
import { useCrossSellSettings, useUpdateCrossSellSettings } from "@/hooks/use-cross-sell-settings";
import { useShippingSettings, useUpdateShippingSettings } from "@/hooks/use-shipping-settings";
import type { CrossSellSettings } from "@/lib/types/cross-sell";
import type { InventorySettings } from "@/lib/types/inventory";
import type { DeliveryZone, ShippingSettings } from "@/lib/types/shipping";

const zoneLabels: Record<DeliveryZone, string> = {
  inside_dhaka: "Inside Dhaka",
  dhaka_suburban: "Dhaka Suburban",
  outside_dhaka: "Outside Dhaka",
};

const deliveryZones: DeliveryZone[] = ["inside_dhaka", "dhaka_suburban", "outside_dhaka"];

function toNumber(value: string) {
  return value === "" ? Number.NaN : Number(value);
}

export default function SettingsPage() {
  return (
    <AdminPage>
      <PageHeader
        title="Settings"
        description="Configure inventory and delivery settings for the admin workflows."
      />

      <InventorySettingsSection />
      <CrossSellSettingsSection />
      <ShippingSettingsSection />
    </AdminPage>
  );
}

function CrossSellSettingsSection() {
  const { data, isLoading, isError, error, refetch } = useCrossSellSettings();

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading cross-sell settings...
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <AdminAlert title="Unable to load cross-sell settings">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{error.message || "The cross-sell settings API returned an error."}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </AdminAlert>
    );
  }

  return data ? (
    <CrossSellSettingsForm key={JSON.stringify(data)} initialSettings={data} />
  ) : (
    <AdminAlert title="Unable to load cross-sell settings">
      The cross-sell settings API returned an empty response.
    </AdminAlert>
  );
}

function CrossSellSettingsForm({ initialSettings }: { initialSettings: CrossSellSettings }) {
  const updateSettings = useUpdateCrossSellSettings();
  const [enabled, setEnabled] = useState(initialSettings.enabled);
  const [maximumRecommendations, setMaximumRecommendations] = useState(String(initialSettings.maximumRecommendations));
  const [minimumPrice, setMinimumPrice] = useState(String(initialSettings.minimumRecommendedProductPrice));
  const [maximumPrice, setMaximumPrice] = useState(
    initialSettings.maximumRecommendedProductPrice == null
      ? ""
      : String(initialSettings.maximumRecommendedProductPrice),
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const parsedMaximumRecommendations = toNumber(maximumRecommendations);
  const parsedMinimumPrice = toNumber(minimumPrice);
  const parsedMaximumPrice = maximumPrice.trim() === "" ? null : Number(maximumPrice);

  const validationError = useMemo(() => {
    if (!Number.isInteger(parsedMaximumRecommendations) || parsedMaximumRecommendations <= 0) {
      return "Maximum recommendations must be a positive whole number.";
    }

    if (!Number.isFinite(parsedMinimumPrice) || parsedMinimumPrice < 0) {
      return "Minimum recommended product price must be zero or greater.";
    }

    if (parsedMaximumPrice !== null) {
      if (!Number.isFinite(parsedMaximumPrice) || parsedMaximumPrice < 0) {
        return "Maximum recommended product price must be zero or greater.";
      }

      if (parsedMaximumPrice < parsedMinimumPrice) {
        return "Maximum recommended product price must be greater than or equal to minimum price.";
      }
    }

    return null;
  }, [parsedMaximumRecommendations, parsedMaximumPrice, parsedMinimumPrice]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSuccessMessage(null);
    if (validationError) return;

    const saved = await updateSettings.mutateAsync({
      singletonKey: "cross_sell_settings",
      enabled,
      maximumRecommendations: parsedMaximumRecommendations,
      minimumRecommendedProductPrice: parsedMinimumPrice,
      maximumRecommendedProductPrice: parsedMaximumPrice,
    });

    setEnabled(saved.enabled);
    setMaximumRecommendations(String(saved.maximumRecommendations));
    setMinimumPrice(String(saved.minimumRecommendedProductPrice));
    setMaximumPrice(
      saved.maximumRecommendedProductPrice == null ? "" : String(saved.maximumRecommendedProductPrice),
    );
    setSuccessMessage("Cross-sell settings saved.");
  };

  return (
    <form onSubmit={onSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Cross-sell Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label className="flex items-center gap-2 rounded-xl border border-[#e8e8e5] bg-white px-3 py-3 text-sm font-medium text-[#0b0b0c]">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => {
                  setSuccessMessage(null);
                  setEnabled(event.target.checked);
                }}
                className="h-4 w-4 rounded border-[#e8e8e5] accent-[#e5161d]"
              />
              Enable Cross-sell
            </label>

            <AdminField label="Maximum Recommendations">
              <Input
                type="number"
                min={1}
                step={1}
                value={maximumRecommendations}
                onChange={(event) => {
                  setSuccessMessage(null);
                  setMaximumRecommendations(event.target.value);
                }}
              />
            </AdminField>

            <AdminField label="Minimum Recommended Product Price">
              <Input
                type="number"
                min={0}
                step={1}
                value={minimumPrice}
                onChange={(event) => {
                  setSuccessMessage(null);
                  setMinimumPrice(event.target.value);
                }}
              />
            </AdminField>

            <AdminField label="Maximum Recommended Product Price">
              <Input
                type="number"
                min={0}
                step={1}
                value={maximumPrice}
                onChange={(event) => {
                  setSuccessMessage(null);
                  setMaximumPrice(event.target.value);
                }}
                placeholder="Unlimited"
              />
            </AdminField>
          </div>

          {validationError ? (
            <AdminAlert title="Validation error" tone="warning">
              {validationError}
            </AdminAlert>
          ) : null}

          {updateSettings.isError ? (
            <AdminAlert title="Unable to save cross-sell settings">
              {updateSettings.error.message || "The cross-sell settings API returned an error."}
            </AdminAlert>
          ) : null}

          {successMessage ? (
            <AdminAlert title="Saved" tone="success">
              {successMessage}
            </AdminAlert>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={Boolean(validationError) || updateSettings.isPending}>
              {updateSettings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Changes
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

function ShippingSettingsSection() {
  const { data, isLoading, isError, error, refetch } = useShippingSettings();

  return (
    <section className="space-y-5">
      <PageHeader
        title="Delivery & Shipping"
        description="Configure delivery zones, charges, estimates, and the normal free delivery threshold."
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading shipping settings...
          </CardContent>
        </Card>
      ) : isError ? (
        <AdminAlert title="Unable to load settings">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error.message || "The shipping settings API returned an error."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </AdminAlert>
      ) : data ? (
        <ShippingSettingsForm key={JSON.stringify(data)} initialSettings={data} />
      ) : (
        <AdminAlert title="Unable to load settings">
          The shipping settings API returned an empty response.
        </AdminAlert>
      )}
    </section>
  );
}

function InventorySettingsSection() {
  const { data, isLoading, isError, error, refetch } = useInventorySettings();

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading inventory settings...
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <AdminAlert title="Unable to load inventory settings">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{error.message || "The inventory settings API returned an error."}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </AdminAlert>
    );
  }

  return data ? (
    <InventorySettingsForm key={JSON.stringify(data)} initialSettings={data} />
  ) : (
    <AdminAlert title="Unable to load inventory settings">
      The inventory settings API returned an empty response.
    </AdminAlert>
  );
}

function InventorySettingsForm({ initialSettings }: { initialSettings: InventorySettings }) {
  const updateSettings = useUpdateInventorySettings();
  const [threshold, setThreshold] = useState(String(initialSettings.defaultLowStockThreshold));
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const parsedThreshold = threshold.trim() === "" ? Number.NaN : Number(threshold);
  const validationError = useMemo(() => {
    if (!Number.isFinite(parsedThreshold)) {
      return "Default low stock threshold is required.";
    }

    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      return "Default low stock threshold must be a non-negative whole number.";
    }

    return null;
  }, [parsedThreshold]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSuccessMessage(null);
    if (validationError) return;

    const saved = await updateSettings.mutateAsync({
      ...initialSettings,
      defaultLowStockThreshold: parsedThreshold,
    });
    setThreshold(String(saved.defaultLowStockThreshold));
    setSuccessMessage("Inventory settings saved.");
  };

  return (
    <form onSubmit={onSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Inventory Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <AdminField label="Default Low Stock Threshold">
            <Input
              type="number"
              min={0}
              step={1}
              value={threshold}
              onChange={(event) => {
                setSuccessMessage(null);
                setThreshold(event.target.value);
              }}
            />
            <p className="mt-2 text-xs text-[#55555b]">
              Items at or below this stock level will be marked as Low Stock.
            </p>
          </AdminField>

          {validationError ? (
            <AdminAlert title="Validation error" tone="warning">
              {validationError}
            </AdminAlert>
          ) : null}

          {updateSettings.isError ? (
            <AdminAlert title="Unable to save inventory settings">
              {updateSettings.error.message || "The inventory settings API returned an error."}
            </AdminAlert>
          ) : null}

          {successMessage ? (
            <AdminAlert title="Saved" tone="success">
              {successMessage}
            </AdminAlert>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={Boolean(validationError) || updateSettings.isPending}>
              {updateSettings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Changes
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

function ShippingSettingsForm({ initialSettings }: { initialSettings: ShippingSettings }) {
  const updateSettings = useUpdateShippingSettings();
  const [form, setForm] = useState<ShippingSettings>(initialSettings);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const validationError = useMemo(() => {
    for (const zone of deliveryZones) {
      const settings = form.zones[zone];
      if (
        !Number.isFinite(settings.charge) ||
        !Number.isFinite(settings.estimatedMinDays) ||
        !Number.isFinite(settings.estimatedMaxDays)
      ) {
        return "Charges and estimated days are required.";
      }
      if (settings.charge < 0 || settings.estimatedMinDays < 0 || settings.estimatedMaxDays < 0) {
        return "Charges and estimated days must be zero or greater.";
      }
      if (settings.estimatedMinDays > settings.estimatedMaxDays) {
        return `${zoneLabels[zone]} minimum days cannot be greater than maximum days.`;
      }
    }

    if (form.freeDeliveryThreshold.enabled && !Number.isFinite(form.freeDeliveryThreshold.minimumOrderValue)) {
      return "Free delivery minimum order value is required.";
    }

    if (form.freeDeliveryThreshold.enabled && form.freeDeliveryThreshold.minimumOrderValue < 0) {
      return "Free delivery minimum order value must be zero or greater.";
    }

    return null;
  }, [form]);

  const updateZone = (zone: DeliveryZone, updates: Partial<ShippingSettings["zones"][DeliveryZone]>) => {
    setSuccessMessage(null);
    setForm((current) => ({
      ...current,
      zones: {
        ...current.zones,
        [zone]: {
          ...current.zones[zone],
          ...updates,
        },
      },
    }));
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSuccessMessage(null);
    if (validationError) return;

    const saved = await updateSettings.mutateAsync(form);
    setForm(saved);
    setSuccessMessage("Shipping settings saved.");
  };

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Delivery Zones</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          {deliveryZones.map((zone) => (
            <div key={zone} className="rounded-2xl border border-[#e8e8e5] p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#0b0b0c]">{zoneLabels[zone]}</h3>
                  <p className="mt-1 text-xs text-[#55555b]">District-based checkout zone.</p>
                </div>
                <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0b0b0c]">
                  <input
                    type="checkbox"
                    checked={form.zones[zone].enabled}
                    onChange={(event) => updateZone(zone, { enabled: event.target.checked })}
                    className="h-4 w-4 rounded border-[#e8e8e5] accent-[#e5161d]"
                  />
                  Enabled
                </label>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <AdminField label="Delivery Charge">
                  <Input
                    type="number"
                    min={0}
                    value={Number.isNaN(form.zones[zone].charge) ? "" : form.zones[zone].charge}
                    onChange={(event) => updateZone(zone, { charge: toNumber(event.target.value) })}
                  />
                </AdminField>
                <AdminField label="Min Days">
                  <Input
                    type="number"
                    min={0}
                    value={Number.isNaN(form.zones[zone].estimatedMinDays) ? "" : form.zones[zone].estimatedMinDays}
                    onChange={(event) => updateZone(zone, { estimatedMinDays: toNumber(event.target.value) })}
                  />
                </AdminField>
                <AdminField label="Max Days">
                  <Input
                    type="number"
                    min={0}
                    value={Number.isNaN(form.zones[zone].estimatedMaxDays) ? "" : form.zones[zone].estimatedMaxDays}
                    onChange={(event) => updateZone(zone, { estimatedMaxDays: toNumber(event.target.value) })}
                  />
                </AdminField>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Free Delivery</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-[minmax(0,220px)_minmax(220px,360px)]">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0b0b0c]">
            <input
              type="checkbox"
              checked={form.freeDeliveryThreshold.enabled}
              onChange={(event) => {
                setSuccessMessage(null);
                setForm((current) => ({
                  ...current,
                  freeDeliveryThreshold: {
                    ...current.freeDeliveryThreshold,
                    enabled: event.target.checked,
                  },
                }));
              }}
              className="h-4 w-4 rounded border-[#e8e8e5] accent-[#e5161d]"
            />
            Enable threshold
          </label>
          <AdminField label="Minimum Order Value">
            <Input
              type="number"
              min={0}
              value={Number.isNaN(form.freeDeliveryThreshold.minimumOrderValue) ? "" : form.freeDeliveryThreshold.minimumOrderValue}
              onChange={(event) => {
                setSuccessMessage(null);
                setForm((current) => ({
                  ...current,
                  freeDeliveryThreshold: {
                    ...current.freeDeliveryThreshold,
                    minimumOrderValue: toNumber(event.target.value),
                  },
                }));
              }}
              disabled={!form.freeDeliveryThreshold.enabled}
            />
          </AdminField>
        </CardContent>
      </Card>

      {validationError ? (
        <AdminAlert title="Validation error" tone="warning">
          {validationError}
        </AdminAlert>
      ) : null}

      {updateSettings.isError ? (
        <AdminAlert title="Unable to save settings">
          {updateSettings.error.message || "The shipping settings API returned an error."}
        </AdminAlert>
      ) : null}

      {successMessage ? (
        <AdminAlert title="Saved" tone="success">
          {successMessage}
        </AdminAlert>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={Boolean(validationError) || updateSettings.isPending}>
          {updateSettings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Settings
        </Button>
      </div>
    </form>
  );
}
