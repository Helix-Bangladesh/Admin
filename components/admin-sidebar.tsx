"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  ChevronDown,
  CircleUserRound,
  GalleryHorizontalEnd,
  Images,
  LayoutDashboard,
  LayoutGrid,
  LayoutPanelTop,
  LogOut,
  Megaphone,
  MoveHorizontal,
  Newspaper,
  Package,
  ScrollText,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  TicketPercent,
  Users,
  Warehouse,
  X,
  Handshake,
  ShieldCheck,
} from "lucide-react";
import type { AuthUser } from "@/lib/types/auth";
import { adminNavItems } from "@/lib/navigation";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

type NavLabel = (typeof adminNavItems)[number]["label"];

type AdminSidebarProps = {
  mobileOpen: boolean;
  user: AuthUser | null;
  onClose: () => void;
  onLogout: () => void;
};

const iconMap = {
  Dashboard: LayoutDashboard,
  Orders: ShoppingBag,
  Products: Package,
  Blog: Newspaper,
  Campaigns: Megaphone,
  Coupons: TicketPercent,
  "Announcement Bar": MoveHorizontal,
  "Just Dropped": Sparkles,
  "Hero Slider": GalleryHorizontalEnd,
  Categories: LayoutGrid,
  "Category Banners": Images,
  "Mega Menu": LayoutPanelTop,
  Inventory: Warehouse,
  Customers: Users,
  "Dealer Enquiries": Handshake,
  "Warranty Registrations": ShieldCheck,
  "Pre-orders": CalendarClock,
  Reviews: Star,
  "Activity Logs": ScrollText,
  Settings,
} as const;

const sections: { title: string; items: NavLabel[] }[] = [
  { title: "MAIN", items: ["Dashboard", "Orders", "Products"] },
  { title: "PROMOTIONS", items: ["Campaigns", "Coupons", "Announcement Bar", "Just Dropped"] },
  { title: "MANAGEMENT", items: ["Inventory", "Customers", "Dealer Enquiries", "Warranty Registrations", "Pre-orders"] },
  { title: "CONTENT", items: ["Reviews", "Hero Slider", "Categories", "Category Banners", "Mega Menu", "Blog"] },
  { title: "AUDIT", items: ["Activity Logs"] },
  { title: "SYSTEM", items: ["Settings"] },
];

function getDisplayName(user: AuthUser | null) {
  return user?.name?.trim() || user?.username?.trim() || "Admin";
}

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * A path can match several entries (`/inventory/ledger` also matches
 * `/inventory`), so the longest match wins. That keeps exactly one row
 * highlighted when a section has sub-items.
 */
function findActiveHref(pathname: string, hrefs: string[]) {
  return hrefs
    .filter((href) => isActivePath(pathname, href))
    .sort((left, right) => right.length - left.length)[0];
}

function SidebarNav({
  pathname,
  onClose,
}: {
  pathname: string;
  onClose: () => void;
}) {
  // Explicit toggles win over the default (open while its subtree is active).
  const [toggledGroups, setToggledGroups] = useState<Record<string, boolean>>({});
  const navHrefs = useMemo(
    () =>
      adminNavItems.flatMap((item) => [item.href, ...(item.children ?? []).map((child) => child.href)]),
    [],
  );
  const activeHref = findActiveHref(pathname, navHrefs);

  return (
    <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-2">
      <div className="space-y-3">
        {sections.map((section) => {
          const items = adminNavItems.filter((item) => section.items.includes(item.label as NavLabel));

          if (items.length === 0) {
            return null;
          }

          return (
            <div key={section.title}>
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#79797f]">
                {section.title}
              </p>
              <div className="space-y-1">
                {items.map((item) => {
                  const Icon = iconMap[item.label as keyof typeof iconMap];
                  const children = item.children ?? [];
                  const hasChildren = children.length > 0;
                  const isGroupActive = hasChildren && isActivePath(pathname, item.href);
                  const containsActiveChild = children.some((child) => child.href === activeHref);
                  // A group parent never takes the accent bar itself — its active child does.
                  const active = !hasChildren && item.href === activeHref;
                  const highlighted = active || containsActiveChild;
                  const expanded = toggledGroups[item.label] ?? isGroupActive;

                  return (
                    <div key={item.href}>
                      <div
                        className={cn(
                          "group relative flex h-11 items-center rounded-[10px] transition-colors duration-150",
                          highlighted ? "bg-[#fce5e6]" : "hover:bg-[#f5f5f3]",
                        )}
                      >
                        <Link
                          href={item.href}
                          onClick={onClose}
                          aria-label={item.label}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors duration-150",
                            highlighted ? "text-[#b90f15]" : "text-[#55555b] hover:text-[#0b0b0c]",
                          )}
                        >
                          {active ? (
                            <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#e5161d]" />
                          ) : null}
                          <Icon
                            className={cn(
                              "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                              highlighted ? "text-[#e5161d]" : "text-current",
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                        </Link>

                        {hasChildren ? (
                          <button
                            type="button"
                            aria-label={`${expanded ? "Collapse" : "Expand"} ${item.label}`}
                            aria-expanded={expanded}
                            onClick={() =>
                              setToggledGroups((current) => ({ ...current, [item.label]: !expanded }))
                            }
                            className="mr-1 flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-[#79797f] transition-colors duration-150 hover:bg-white hover:text-[#b90f15]"
                          >
                            <ChevronDown
                              className={cn(
                                "h-4 w-4 transition-transform duration-200",
                                expanded ? "rotate-0" : "-rotate-90",
                              )}
                            />
                          </button>
                        ) : null}
                      </div>

                      {hasChildren && expanded ? (
                        <div className="mt-1 space-y-1">
                          {children.map((child) => {
                            const childActive = child.href === activeHref;

                            return (
                              <Link
                                key={child.href}
                                href={child.href}
                                onClick={onClose}
                                aria-current={childActive ? "page" : undefined}
                                className={cn(
                                  "relative flex h-9 items-center rounded-[10px] pl-9 pr-3 text-[13px] font-medium transition-colors duration-150",
                                  childActive
                                    ? "bg-[#fce5e6] text-[#b90f15]"
                                    : "text-[#55555b] hover:bg-[#f5f5f3] hover:text-[#0b0b0c]",
                                )}
                              >
                                {childActive ? (
                                  <span className="absolute left-3 top-1/2 h-4 w-1 -translate-y-1/2 rounded-r-full bg-[#e5161d]" />
                                ) : null}
                                <span className="truncate">{child.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function SidebarFooter({
  user,
  onLogout,
}: {
  user: AuthUser | null;
  onLogout: () => void;
}) {
  return (
    <div className="border-t border-[#e8e8e5] p-4">
      <div className="rounded-[14px] border border-white/70 bg-white/70 px-3 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#fce5e6] text-[#b90f15]">
            {user?.avatar ? (
              <img src={user.avatar} alt={getDisplayName(user)} className="h-full w-full object-cover" />
            ) : (
              <CircleUserRound className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#0b0b0c]">{getDisplayName(user)}</p>
            <p className="truncate text-xs text-[#79797f]">Administrator</p>
          </div>
        </div>
      </div>

      <Button
        type="button"
        variant="ghost"
        onClick={onLogout}
        title="Logout"
        aria-label="Logout"
        className="mt-3 h-11 w-full justify-start rounded-[12px] px-3 text-[#55555b] hover:bg-[#fef3f3] hover:text-[#b90f15]"
      >
        <LogOut className="h-[18px] w-[18px]" />
        <span>Logout</span>
      </Button>
    </div>
  );
}

function SidebarShell({
  pathname,
  user,
  onClose,
  onLogout,
}: {
  pathname: string;
  user: AuthUser | null;
  onClose: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="admin-glass flex h-full w-full flex-col overflow-hidden rounded-[22px] text-ink">
      <div className="flex h-16 items-center border-b border-[#e8e8e5] px-4">
        <Link href="/dashboard" onClick={onClose} className="flex items-center gap-3" aria-label="Helix Admin">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-ink text-[20px] font-semibold leading-none text-white">
            H
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold leading-none tracking-[-0.06em]">Helix<span className="text-[#e5161d]">.</span></span>
            <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[0.22em] text-[#79797f]">
              Admin
            </span>
          </span>
        </Link>
      </div>

      <SidebarNav pathname={pathname} onClose={onClose} />
      <SidebarFooter user={user} onLogout={onLogout} />
    </div>
  );
}

export function AdminSidebar({ mobileOpen, user, onClose, onLogout }: AdminSidebarProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  return (
    <>
      <aside className="fixed left-0 top-0 z-40 hidden h-dvh w-[248px] p-3 lg:flex">
        <SidebarShell pathname={pathname} user={user} onClose={onClose} onLogout={onLogout} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-[#0b0b0c]/25 backdrop-blur-sm"
            aria-label="Close sidebar"
            onClick={onClose}
          />
          <div className="absolute left-0 top-0 h-full w-[min(84vw,320px)] p-3">
            <div className="admin-glass-strong flex h-full min-h-0 flex-col overflow-hidden rounded-[22px]">
              <div className="flex h-16 items-center justify-between border-b border-[#e8e8e5] px-4">
                <Link href="/dashboard" onClick={onClose} className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-ink text-[20px] font-semibold leading-none text-white">
                    H
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-none tracking-[-0.06em]">Helix<span className="text-[#e5161d]">.</span></span>
                    <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[0.22em] text-[#79797f]">
                      Admin
                    </span>
                  </span>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 rounded-lg p-0 text-[#79797f] hover:bg-[#f5f5f3] hover:text-[#0b0b0c]"
                  onClick={onClose}
                  aria-label="Close sidebar"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <SidebarNav pathname={pathname} onClose={onClose} />
              <SidebarFooter user={user} onLogout={onLogout} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
