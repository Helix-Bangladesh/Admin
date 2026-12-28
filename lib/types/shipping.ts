export type DeliveryZone = "inside_dhaka" | "dhaka_suburban" | "outside_dhaka";

export type ShippingZoneSettings = {
  enabled: boolean;
  charge: number;
  estimatedMinDays: number;
  estimatedMaxDays: number;
};

export type ShippingSettings = {
  singletonKey: "shipping_settings";
  zones: Record<DeliveryZone, ShippingZoneSettings>;
  freeDeliveryThreshold: {
    enabled: boolean;
    minimumOrderValue: number;
  };
  addressRequirements: {
    landmarkRequired: boolean;
  };
};
