export type CrossSellSettings = {
  singletonKey: "cross_sell_settings";
  enabled: boolean;
  maximumRecommendations: number;
  minimumRecommendedProductPrice: number;
  maximumRecommendedProductPrice?: number | null;
};
