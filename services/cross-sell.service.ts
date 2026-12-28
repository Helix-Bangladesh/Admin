import { api } from "@/lib/api";
import type { CrossSellSettings } from "@/lib/types/cross-sell";

const DEFAULT_CROSS_SELL_SETTINGS: CrossSellSettings = {
  singletonKey: "cross_sell_settings",
  enabled: true,
  maximumRecommendations: 2,
  minimumRecommendedProductPrice: 0,
  maximumRecommendedProductPrice: null,
};

function normalizeSettings(settings?: Partial<CrossSellSettings>): CrossSellSettings {
  const maximumRecommendations =
    Number.isInteger(settings?.maximumRecommendations) &&
    (settings?.maximumRecommendations ?? 0) > 0
      ? settings?.maximumRecommendations ?? DEFAULT_CROSS_SELL_SETTINGS.maximumRecommendations
      : DEFAULT_CROSS_SELL_SETTINGS.maximumRecommendations;
  const minimumRecommendedProductPrice =
    typeof settings?.minimumRecommendedProductPrice === "number" &&
    Number.isFinite(settings.minimumRecommendedProductPrice) &&
    settings.minimumRecommendedProductPrice >= 0
      ? settings.minimumRecommendedProductPrice
      : DEFAULT_CROSS_SELL_SETTINGS.minimumRecommendedProductPrice;
  const maximumRecommendedProductPrice =
    typeof settings?.maximumRecommendedProductPrice === "number" &&
    Number.isFinite(settings.maximumRecommendedProductPrice) &&
    settings.maximumRecommendedProductPrice >= minimumRecommendedProductPrice
      ? settings.maximumRecommendedProductPrice
      : null;

  return {
    singletonKey: "cross_sell_settings",
    enabled: settings?.enabled ?? DEFAULT_CROSS_SELL_SETTINGS.enabled,
    maximumRecommendations,
    minimumRecommendedProductPrice,
    maximumRecommendedProductPrice,
  };
}

export const crossSellService = {
  async getSettings(): Promise<CrossSellSettings> {
    const response = await api.get<{ success: boolean; settings: CrossSellSettings }>("/admin/settings/cross-sell");
    return normalizeSettings(response.data.settings);
  },

  async updateSettings(payload: CrossSellSettings): Promise<CrossSellSettings> {
    const response = await api.put<{ success: boolean; settings: CrossSellSettings }>(
      "/admin/settings/cross-sell",
      payload,
    );
    return normalizeSettings(response.data.settings);
  },
};
