import { api } from "@/lib/api";
import type {
  InventoryActionResponse,
  InventoryItemSnapshot,
  InventoryManualAction,
  InventorySettings,
  InventoryTransaction,
  InventoryTransactionListResult,
  InventoryTransactionQuery,
} from "@/lib/types/inventory";

const DEFAULT_INVENTORY_SETTINGS: InventorySettings = {
  singletonKey: "inventory_settings",
  defaultLowStockThreshold: 5,
};

function normalizeSettings(settings?: Partial<InventorySettings>): InventorySettings {
  return {
    singletonKey: "inventory_settings",
    defaultLowStockThreshold:
      Number.isInteger(settings?.defaultLowStockThreshold) &&
        (settings?.defaultLowStockThreshold ?? 0) >= 0
        ? settings?.defaultLowStockThreshold ?? DEFAULT_INVENTORY_SETTINGS.defaultLowStockThreshold
        : DEFAULT_INVENTORY_SETTINGS.defaultLowStockThreshold,
  };
}

export const inventoryService = {
  async getSettings(): Promise<InventorySettings> {
    const response = await api.get<{ success: boolean; settings: InventorySettings }>("/admin/settings/inventory");
    return normalizeSettings(response.data.settings);
  },

  async updateSettings(payload: InventorySettings): Promise<InventorySettings> {
    const response = await api.put<{ success: boolean; settings: InventorySettings }>(
      "/admin/settings/inventory",
      payload,
    );
    return normalizeSettings(response.data.settings);
  },

  /**
   * Ledger search. Undefined/empty filters are dropped so the backend applies
   * its own defaults instead of receiving literal "" values.
   */
  async getTransactions(query: InventoryTransactionQuery = {}): Promise<InventoryTransactionListResult> {
    const params: Record<string, string | number> = {};

    if (query.itemType) params.itemType = query.itemType;
    if (query.itemId) params.itemId = query.itemId;
    if (query.transactionType) params.transactionType = query.transactionType;
    if (query.performedBy) params.performedBy = query.performedBy;
    if (query.from) params.from = query.from;
    if (query.to) params.to = query.to;
    if (query.sort) params.sort = query.sort;
    if (query.page) params.page = query.page;
    if (query.limit) params.limit = query.limit;

    const response = await api.get<{ success: boolean } & InventoryTransactionListResult>(
      "/admin/inventory/transactions",
      { params },
    );

    return {
      items: response.data.items ?? [],
      total: response.data.total ?? 0,
      page: response.data.page ?? 1,
      limit: response.data.limit ?? 25,
      totalPages: Math.max(response.data.totalPages ?? 1, 1),
    };
  },

  async getTransaction(transactionId: string): Promise<InventoryTransaction> {
    const response = await api.get<{ success: boolean; transaction: InventoryTransaction }>(
      `/admin/inventory/transactions/${transactionId}`,
    );
    return response.data.transaction;
  },

  /** Current stock snapshot plus that item's movement history. */
  async getItemHistory(
    itemType: "product" | "combo",
    itemId: string,
    query: InventoryTransactionQuery = {},
  ): Promise<{ item: InventoryItemSnapshot } & InventoryTransactionListResult> {
    const params: Record<string, string | number> = {};

    if (query.transactionType) params.transactionType = query.transactionType;
    if (query.sort) params.sort = query.sort;
    if (query.page) params.page = query.page;
    if (query.limit) params.limit = query.limit;

    const response = await api.get<
      { success: boolean; item: InventoryItemSnapshot } & InventoryTransactionListResult
    >(`/admin/inventory/${itemType}/${itemId}/history`, { params });

    return {
      item: response.data.item,
      items: response.data.items ?? [],
      total: response.data.total ?? 0,
      page: response.data.page ?? 1,
      limit: response.data.limit ?? 50,
      totalPages: Math.max(response.data.totalPages ?? 1, 1),
    };
  },

  /**
   * Records a manual stock movement. The backend derives the actor from the auth
   * token and applies the stock change and ledger row atomically.
   */
  async applyAction(
    action: InventoryManualAction,
    payload: {
      itemType: "product" | "combo";
      itemId: string;
      quantity?: number;
      targetStock?: number;
      reason?: string;
      note?: string;
    },
  ): Promise<InventoryActionResponse> {
    const response = await api.post<InventoryActionResponse>(`/admin/inventory/${action}`, payload);
    return response.data;
  },
};
