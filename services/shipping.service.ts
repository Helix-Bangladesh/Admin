import { api } from "@/lib/api";
import type { DeliveryZone, ShippingSettings, ShippingZoneSettings } from "@/lib/types/shipping";

const defaultZoneSettings: Record<DeliveryZone, ShippingZoneSettings> = {
  inside_dhaka: {
    enabled: true,
    charge: 80,
    estimatedMinDays: 1,
    estimatedMaxDays: 2,
  },
  dhaka_suburban: {
    enabled: true,
    charge: 100,
    estimatedMinDays: 1,
    estimatedMaxDays: 3,
  },
  outside_dhaka: {
    enabled: true,
    charge: 150,
    estimatedMinDays: 2,
    estimatedMaxDays: 4,
  },
};

const zones: DeliveryZone[] = ["inside_dhaka", "dhaka_suburban", "outside_dhaka"];

function normalizeZoneSettings(value: Partial<ShippingZoneSettings> | undefined, fallback: ShippingZoneSettings) {
  return {
    enabled: value?.enabled ?? fallback.enabled,
    charge: value?.charge ?? fallback.charge,
    estimatedMinDays: value?.estimatedMinDays ?? fallback.estimatedMinDays,
    estimatedMaxDays: value?.estimatedMaxDays ?? fallback.estimatedMaxDays,
  };
}

function normalizeSettings(settings: ShippingSettings): ShippingSettings {
  return {
    singletonKey: "shipping_settings",
    zones: zones.reduce(
      (result, zone) => ({
        ...result,
        [zone]: normalizeZoneSettings(settings.zones?.[zone], defaultZoneSettings[zone]),
      }),
      {} as ShippingSettings["zones"],
    ),
    freeDeliveryThreshold: {
      enabled: settings.freeDeliveryThreshold?.enabled ?? true,
      minimumOrderValue: settings.freeDeliveryThreshold?.minimumOrderValue ?? 2000,
    },
    addressRequirements: {
      landmarkRequired: settings.addressRequirements?.landmarkRequired ?? false,
    },
  };
}

export const shippingService = {
  async getSettings(): Promise<ShippingSettings> {
    const response = await api.get<{ success: boolean; settings: ShippingSettings }>("/admin/settings/shipping");
    return normalizeSettings(response.data.settings);
  },

  async updateSettings(payload: ShippingSettings): Promise<ShippingSettings> {
    const response = await api.put<{ success: boolean; settings: ShippingSettings }>("/admin/settings/shipping", payload);
    return normalizeSettings(response.data.settings);
  },
};
