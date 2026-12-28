"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { AdminAlert, AdminField, AdminPage, AdminSelect } from "@/components/admin-ui";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useMegaMenu, useUpdateMegaMenu } from "@/hooks/use-mega-menu";
import { formatApiError } from "@/lib/api-errors";
import {
  MEGA_MENU_TARGET_LABELS,
  MEGA_MENU_TARGET_OPTIONS,
  MEGA_MENU_VIEW_ALL_HREF,
  megaMenuTargetHref,
} from "@/lib/mega-menu-options";
import {
  MEGA_MENU_TARGET_KINDS,
  type MegaMenuItem,
  type MegaMenuSettings,
  type MegaMenuTab,
  type MegaMenuTabId,
  type MegaMenuTargetKind,
} from "@/lib/types/mega-menu";

const MAX_ITEM_LABEL_LENGTH = 80;
const MAX_TARGET_VALUE_LENGTH = 120;
const MAX_GROUP_LENGTH = 80;
const MAX_TAB_MAX_ITEMS = 30;
const MAX_ITEMS_PER_TAB = 100;

let fallbackIdCounter = 0;

/** Stable React key / stored id for a freshly added row. */
const createItemId = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  fallbackIdCounter += 1;
  return `item-${Date.now()}-${fallbackIdCounter}`;
};

export default function MegaMenuPage() {
  const { data, isLoading, isError, error, refetch } = useMegaMenu();

  return (
    <AdminPage>
      <PageHeader
        title="Mega Menu"
        description="The tabbed panel behind “Shop” in the storefront navbar. Curated by hand — nothing here is derived from product data. Hidden items never reach the storefront."
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading the mega menu...
          </CardContent>
        </Card>
      ) : isError ? (
        <AdminAlert title="Unable to load the mega menu">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error?.message || "The mega menu API returned an error."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </AdminAlert>
      ) : data ? (
        // No `key` here on purpose: remounting on every refetch would wipe the
        // "Saved" confirmation right after saving.
        <MegaMenuForm initialSettings={data} />
      ) : (
        <AdminAlert title="Unable to load the mega menu">
          The mega menu API returned an empty response.
        </AdminAlert>
      )}
    </AdminPage>
  );
}

function MegaMenuForm({ initialSettings }: { initialSettings: MegaMenuSettings }) {
  const updateSettings = useUpdateMegaMenu();

  const [tabs, setTabs] = useState<MegaMenuTab[]>(() =>
    initialSettings.tabs.map((tab) => ({
      ...tab,
      items: tab.items.map((item) => ({ ...item, target: { ...item.target } })),
    })),
  );
  const [activeTabId, setActiveTabId] = useState<MegaMenuTabId>(
    initialSettings.tabs[0]?.id ?? "product",
  );
  const [status, setStatus] = useState<{ tone: "success" | "danger"; message: string } | null>(
    null,
  );

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  const validationError = useMemo(() => {
    for (const tab of tabs) {
      if (!tab.label.trim()) {
        return "Every tab needs a label.";
      }

      if (!Number.isInteger(tab.maxItems) || tab.maxItems < 1 || tab.maxItems > MAX_TAB_MAX_ITEMS) {
        return `“${tab.label}” max items must be a whole number between 1 and ${MAX_TAB_MAX_ITEMS}.`;
      }

      if (tab.items.length > MAX_ITEMS_PER_TAB) {
        return `“${tab.label}” can hold at most ${MAX_ITEMS_PER_TAB} items.`;
      }

      for (const item of tab.items) {
        if (!item.label.trim()) {
          return `Every item in “${tab.label}” needs a label.`;
        }

        if (item.label.trim().length > MAX_ITEM_LABEL_LENGTH) {
          return `Item labels must be ${MAX_ITEM_LABEL_LENGTH} characters or fewer.`;
        }

        if (!item.target.value.trim()) {
          return `“${item.label.trim()}” needs a destination.`;
        }

        if (item.target.value.trim().length > MAX_TARGET_VALUE_LENGTH) {
          return `Destinations must be ${MAX_TARGET_VALUE_LENGTH} characters or fewer.`;
        }

        if ((item.group ?? "").trim().length > MAX_GROUP_LENGTH) {
          return `Group labels must be ${MAX_GROUP_LENGTH} characters or fewer.`;
        }
      }
    }

    return null;
  }, [tabs]);

  function patchTab(tabId: MegaMenuTabId, patch: Partial<MegaMenuTab>) {
    setTabs((current) => current.map((tab) => (tab.id === tabId ? { ...tab, ...patch } : tab)));
  }

  function patchItem(tabId: MegaMenuTabId, itemId: string, patch: Partial<MegaMenuItem>) {
    setTabs((current) =>
      current.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              items: tab.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
            }
          : tab,
      ),
    );
  }

  function patchItemTarget(
    tabId: MegaMenuTabId,
    itemId: string,
    patch: Partial<MegaMenuItem["target"]>,
  ) {
    setTabs((current) =>
      current.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              items: tab.items.map((item) =>
                item.id === itemId ? { ...item, target: { ...item.target, ...patch } } : item,
              ),
            }
          : tab,
      ),
    );
  }

  function addItem(tabId: MegaMenuTabId) {
    setTabs((current) =>
      current.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              items: [
                ...tab.items,
                {
                  id: createItemId(),
                  label: "",
                  target: { kind: "category", value: "" },
                  visible: true,
                },
              ],
            }
          : tab,
      ),
    );
  }

  function removeItem(tabId: MegaMenuTabId, itemId: string) {
    setTabs((current) =>
      current.map((tab) =>
        tab.id === tabId
          ? { ...tab, items: tab.items.filter((item) => item.id !== itemId) }
          : tab,
      ),
    );
  }

  /** Moves a row one position; the array order IS the storefront order. */
  function moveItem(tabId: MegaMenuTabId, index: number, delta: -1 | 1) {
    setTabs((current) =>
      current.map((tab) => {
        if (tab.id !== tabId) return tab;

        const destination = index + delta;
        if (destination < 0 || destination >= tab.items.length) return tab;

        const items = [...tab.items];
        const [moved] = items.splice(index, 1);
        items.splice(destination, 0, moved);

        return { ...tab, items };
      }),
    );
  }

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (validationError || !activeTab) return;

    setStatus(null);

    const payload: MegaMenuSettings = {
      singletonKey: "mega_menu",
      tabs: tabs.map((tab) => ({
        ...tab,
        label: tab.label.trim(),
        items: tab.items.map((item) => ({
          ...item,
          label: item.label.trim(),
          group: item.group?.trim() || undefined,
          target: { kind: item.target.kind, value: item.target.value.trim() },
        })),
      })),
    };

    try {
      await updateSettings.mutateAsync(payload);
      setStatus({
        tone: "success",
        message: "Saved. The storefront picks this up within a minute.",
      });
    } catch (requestError) {
      setStatus({
        tone: "danger",
        message: formatApiError(requestError, "Unable to save the mega menu."),
      });
    }
  };

  return (
    <form className="space-y-5" onSubmit={onSubmit} noValidate>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e8e8e5] bg-white p-2">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTabId(tab.id)}
              aria-pressed={isActive}
              className={
                "rounded-xl px-4 py-2 text-sm font-medium transition-colors " +
                (isActive
                  ? "bg-[#e5161d] text-white"
                  : "text-[#55555b] hover:bg-[#f4f4f2] hover:text-[#0b0b0c]")
              }
            >
              {tab.label || tab.id}
              <span className={isActive ? "ml-2 text-white/80" : "ml-2 text-[#97979d]"}>
                {tab.items.length}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab ? (
        <Card>
          <CardHeader>
            <CardTitle>{activeTab.label || activeTab.id} tab</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-3">
              <AdminField label="Tab label">
                <Input
                  value={activeTab.label}
                  onChange={(event) => patchTab(activeTab.id, { label: event.target.value })}
                  placeholder="By Product"
                />
              </AdminField>
              <AdminField label="Max items to show">
                <Input
                  type="number"
                  min="1"
                  max={String(MAX_TAB_MAX_ITEMS)}
                  value={String(activeTab.maxItems)}
                  onChange={(event) =>
                    patchTab(activeTab.id, { maxItems: Number(event.target.value) })
                  }
                />
              </AdminField>
              <AdminField label="Grouping">
                <label className="flex h-10 items-center gap-2 text-sm text-[#0b0b0c]">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={activeTab.grouped}
                    onChange={(event) => patchTab(activeTab.id, { grouped: event.target.checked })}
                  />
                  Group items by their group label
                </label>
              </AdminField>
            </div>

            <p className="text-xs leading-5 text-[#97979d]">
              {activeTab.items.length > activeTab.maxItems
                ? `Showing the first ${activeTab.maxItems}. “View All” links to ${MEGA_MENU_VIEW_ALL_HREF}.`
                : `All ${activeTab.items.length} item(s) fit — no “View All” link is shown.`}
            </p>

            <div className="space-y-3">
              {activeTab.items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e8e8e5] px-4 py-6 text-center text-sm text-[#55555b]">
                  No items yet. Add one below.
                </p>
              ) : null}

              {activeTab.items.map((item, index) => (
                <div key={item.id} className="rounded-2xl border border-[#e8e8e5] bg-[#ffffff] p-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="flex shrink-0 flex-col gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 w-8 p-0"
                        disabled={index === 0}
                        aria-label={`Move ${item.label || "item"} up`}
                        onClick={() => moveItem(activeTab.id, index, -1)}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 w-8 p-0"
                        disabled={index === activeTab.items.length - 1}
                        aria-label={`Move ${item.label || "item"} down`}
                        onClick={() => moveItem(activeTab.id, index, 1)}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="grid min-w-0 basis-full gap-4 md:flex-1 md:grid-cols-2 xl:grid-cols-4">
                      <AdminField label="Label">
                        <Input
                          value={item.label}
                          onChange={(event) =>
                            patchItem(activeTab.id, item.id, { label: event.target.value })
                          }
                          placeholder="Power Banks"
                        />
                      </AdminField>

                      <AdminField label="Destination type">
                        <AdminSelect
                          value={item.target.kind}
                          onChange={(event) =>
                            patchItemTarget(activeTab.id, item.id, {
                              kind: event.target.value as MegaMenuTargetKind,
                            })
                          }
                        >
                          {MEGA_MENU_TARGET_KINDS.map((kind) => (
                            <option key={kind} value={kind}>
                              {MEGA_MENU_TARGET_LABELS[kind]}
                            </option>
                          ))}
                        </AdminSelect>
                      </AdminField>

                      <AdminField label="Destination value">
                        <Input
                          value={item.target.value}
                          list={`mega-menu-target-${item.id}`}
                          onChange={(event) =>
                            patchItemTarget(activeTab.id, item.id, { value: event.target.value })
                          }
                          placeholder="power-banks"
                        />
                        <datalist id={`mega-menu-target-${item.id}`}>
                          {MEGA_MENU_TARGET_OPTIONS[item.target.kind].map((option) => (
                            <option key={option} value={option} />
                          ))}
                        </datalist>
                      </AdminField>

                      <AdminField label="Group (optional)">
                        <Input
                          value={item.group ?? ""}
                          onChange={(event) =>
                            patchItem(activeTab.id, item.id, {
                              group: event.target.value || undefined,
                            })
                          }
                          placeholder="Cleanse"
                        />
                      </AdminField>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 shrink-0"
                      aria-label={`Delete ${item.label || "item"}`}
                      onClick={() => removeItem(activeTab.id, item.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 pl-11 text-xs text-[#97979d]">
                    <label className="flex items-center gap-2 text-[#55555b]">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={item.visible}
                        onChange={(event) =>
                          patchItem(activeTab.id, item.id, { visible: event.target.checked })
                        }
                      />
                      Show in Mega Menu
                    </label>
                    <span>
                      Links to{" "}
                      <span className="font-medium text-[#55555b]">
                        {megaMenuTargetHref(item.target) || "—"}
                      </span>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => addItem(activeTab.id)}
              disabled={activeTab.items.length >= MAX_ITEMS_PER_TAB}
            >
              <Plus className="h-4 w-4" />
              Add item
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {validationError ? (
        <AdminAlert title="Validation error" tone="warning">
          {validationError}
        </AdminAlert>
      ) : null}

      {status ? (
        <AdminAlert
          title={status.tone === "success" ? "Saved" : "Unable to save"}
          tone={status.tone}
        >
          {status.message}
        </AdminAlert>
      ) : null}

      <div className="flex items-center justify-end gap-3">
        <Button type="submit" disabled={Boolean(validationError) || updateSettings.isPending}>
          {updateSettings.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save mega menu
        </Button>
      </div>
    </form>
  );
}
