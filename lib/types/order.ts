export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const;

export const PAYMENT_STATUSES = ["pending", "paid", "failed"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMethod = "cash_on_delivery";
export type OrderItemType = "product" | "combo";

export type OrderCustomer = {
  id?: string;
  name: string;
  phone: string;
  email?: string;
};

export type OrderItem = {
  itemType: OrderItemType;
  sourceId: string;
  productId?: string;
  comboId?: string;
  title: string;
  quantity: number;
  price: number;
  thumbnail: string;
  fulfillmentType?: "regular" | "pre_order";
  preOrderSnapshot?: {
    expectedArrivalDate?: string;
    customerMessage?: string;
    quantityLimit?: number;
  };
};

export type OrderShippingAddress = {
  name: string;
  phone: string;
  division?: string;
  district?: string;
  deliveryZone: "inside_dhaka" | "dhaka_suburban" | "outside_dhaka";
  area: string;
  address: string;
  landmark?: string;
};

export type OrderShippingSnapshot = {
  zone: "inside_dhaka" | "dhaka_suburban" | "outside_dhaka";
  baseCharge: number;
  finalCharge: number;
  isFreeDelivery: boolean;
  freeDeliveryReason?: "threshold" | "campaign";
  estimatedMinDays: number;
  estimatedMaxDays: number;
};

export type Order = {
  id: string;
  orderNumber: string;
  orderId?: string;
  userId?: string;
  customer: OrderCustomer;
  items: OrderItem[];
  itemsCount?: number;
  shippingAddress: OrderShippingAddress;
  itemsTotal: number;
  shippingFee: number;
  shipping?: OrderShippingSnapshot;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  status?: OrderStatus;
  trackingStatus?: OrderStatus;
  containsPreOrder?: boolean;
  expectedReadinessDate?: string;
  statusHistory?: Array<{
    status: OrderStatus;
    changedBy?: string;
    resolvedActorName?: string;
    timestamp: string;
    note?: string;
  }>;
  createdAt?: string;
  updatedAt?: string;
};

export type OrderListFilters = {
  search?: string;
  orderStatus?: OrderStatus | "";
  paymentStatus?: PaymentStatus | "";
  fulfillment?: "regular" | "pre_order" | "";
  page: number;
  limit: number;
};

export type OrdersResponse = {
  success: boolean;
  count: number;
  page: number;
  limit: number;
  totalPages: number;
  orders: Order[];
};

export type OrderResponse = {
  success: boolean;
  order: Order;
};

export type OrderStatusUpdatePayload = {
  orderStatus: OrderStatus;
};
