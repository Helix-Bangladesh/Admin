"use client";

import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { comboService } from "@/services/combo.service";
import { inventoryService } from "@/services/inventory.service";
import { productService } from "@/services/product.service";
import { ADMIN_DASHBOARD_SUMMARY_QUERY_KEY } from "@/hooks/use-dashboard";
import type { Combo } from "@/lib/types/combo";
import type {
  InventorySettings,
  InventoryTransactionListResult,
  InventoryTransactionQuery,
} from "@/lib/types/inventory";
import type { Product } from "@/lib/types/product";

export const INVENTORY_QUERY_KEY = ["admin-inventory"] as const;
export const INVENTORY_SETTINGS_QUERY_KEY = ["admin-inventory-settings"] as const;
export const INVENTORY_TRANSACTIONS_QUERY_KEY = ["admin-inventory-transactions"] as const;
export const INVENTORY_ITEM_HISTORY_QUERY_KEY = ["admin-inventory-history"] as const;

const PAGE_SIZE = 100;

async function fetchAllProducts(): Promise<Product[]> {
  const firstPage = await productService.getProducts({ page: 1, limit: PAGE_SIZE });
  const totalPages = Math.max(firstPage.totalPages ?? 1, 1);

  if (totalPages === 1) {
    return firstPage.products;
  }

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      productService.getProducts({ page: index + 2, limit: PAGE_SIZE }),
    ),
  );

  return [firstPage, ...remainingPages].flatMap((page) => page.products);
}

async function fetchAllCombos(): Promise<Combo[]> {
  const firstPage = await comboService.getCombos({ page: 1, limit: PAGE_SIZE });
  const totalPages = Math.max(firstPage.totalPages ?? 1, 1);

  if (totalPages === 1) {
    return firstPage.combos;
  }

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      comboService.getCombos({ page: index + 2, limit: PAGE_SIZE }),
    ),
  );

  return [firstPage, ...remainingPages].flatMap((page) => page.combos);
}

export type InventoryCatalog = {
  products: Product[];
  combos: Combo[];
  settings: InventorySettings;
};

export function useInventoryCatalog() {
  return useQuery<InventoryCatalog, Error>({
    queryKey: INVENTORY_QUERY_KEY,
    queryFn: async () => {
      const [products, combos, settings] = await Promise.all([
        fetchAllProducts(),
        fetchAllCombos(),
        inventoryService.getSettings(),
      ]);
      return { products, combos, settings };
    },
  });
}

export function useInventorySettings() {
  return useQuery<InventorySettings, Error>({
    queryKey: INVENTORY_SETTINGS_QUERY_KEY,
    queryFn: () => inventoryService.getSettings(),
  });
}

export function useUpdateInventorySettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: InventorySettings) => inventoryService.updateSettings(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: INVENTORY_SETTINGS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY }),
      ]);
    },
  });
}

/** Global ledger feed (audit trail across every product and combo). */
export function useInventoryTransactions(
  query: InventoryTransactionQuery = {},
  options: { enabled?: boolean } = {},
) {
  return useQuery<InventoryTransactionListResult, Error>({
    queryKey: [...INVENTORY_TRANSACTIONS_QUERY_KEY, query],
    queryFn: () => inventoryService.getTransactions(query),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** Ledger for a single item, with that item's current stock snapshot. */
export function useInventoryItemHistory(
  itemType: "product" | "combo",
  itemId: string | undefined,
  query: InventoryTransactionQuery = {},
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [...INVENTORY_ITEM_HISTORY_QUERY_KEY, itemType, itemId ?? "none", query],
    queryFn: () => inventoryService.getItemHistory(itemType, itemId as string, query),
    placeholderData: keepPreviousData,
    enabled: (options.enabled ?? true) && Boolean(itemId),
  });
}

/**
 * Records a manual stock movement. Stock and ledger change together on the
 * server, so a success always invalidates the catalog view as well.
 */
export function useInventoryAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Parameters<typeof inventoryService.applyAction>[1] & {
      action: Parameters<typeof inventoryService.applyAction>[0];
    }) => {
      const { action, ...body } = payload;
      return inventoryService.applyAction(action, body);
    },
    onSuccess: async (_result, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: INVENTORY_TRANSACTIONS_QUERY_KEY }),
        queryClient.invalidateQueries({
          queryKey: [...INVENTORY_ITEM_HISTORY_QUERY_KEY, variables.itemType, variables.itemId],
        }),
        queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-combos"] }),
      ]);
    },
  });
}
