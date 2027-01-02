"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { AdminHeader } from "@/components/admin-header";
import { AdminSidebar } from "@/components/admin-sidebar";
import { AdminToaster } from "@/components/admin-toaster";
import { useAdminAuth } from "@/lib/admin-auth";

const routeLabels: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/products": "Products",
  "/combos": "Combos",
  "/blog": "Blog",
  "/campaigns": "Campaigns",
  "/coupons": "Coupons",
  "/hero-slides": "Hero Slider",
  "/home-promise-bar": "Promise Bar",
  "/just-dropped": "Just Dropped",
  "/categories": "Categories",
  "/category-banners": "Category Banners",
  "/orders": "Orders",
  "/inventory": "Inventory",
  "/inventory/ledger": "Inventory / Ledger",
  "/activity-logs": "Activity Logs",
  "/activity-logs/participants": "Activity Logs / Participants",
  "/customers": "Customers",
  "/reviews": "Reviews",
  "/settings": "Settings",
  "/brands": "Brands",
  "/announcement-bar": "Announcement Bar",
  "/mega-menu": "Mega Menu",
  "/dealer-enquiries": "Dealer Enquiries",
  "/cubexo-warranty": "CUBEXO WARRANTY / Overview",
  "/cubexo-warranty/registrations": "CUBEXO WARRANTY / All Registrations",
  "/cubexo-warranty/active": "CUBEXO WARRANTY / Active",
  "/cubexo-warranty/expired": "CUBEXO WARRANTY / Expired",
  "/cubexo-warranty/products": "CUBEXO WARRANTY / Products",
  "/cubexo-warranty/serials": "CUBEXO WARRANTY / Serial Numbers",
  "/warranty-registrations": "Warranty",
  "/pre-orders": "Pre-orders",
};

function getSectionLabel(pathname: string) {
  if (pathname.startsWith("/products")) return routeLabels["/products"];
  if (pathname.startsWith("/combos")) return routeLabels["/combos"];
  if (pathname.startsWith("/blog")) return routeLabels["/blog"];
  if (pathname.startsWith("/campaigns")) return routeLabels["/campaigns"];
  if (pathname.startsWith("/coupons")) return routeLabels["/coupons"];
  if (pathname.startsWith("/hero-slides")) return routeLabels["/hero-slides"];
  if (pathname.startsWith("/home-promise-bar")) return routeLabels["/home-promise-bar"];
  if (pathname.startsWith("/just-dropped")) return routeLabels["/just-dropped"];
  if (pathname.startsWith("/categories")) return routeLabels["/categories"];
  if (pathname.startsWith("/category-banners")) return routeLabels["/category-banners"];
  if (pathname.startsWith("/orders")) return routeLabels["/orders"];
  // Nested inventory routes must be checked before their parent prefix.
  if (pathname.startsWith("/inventory/ledger")) return routeLabels["/inventory/ledger"];
  if (pathname.startsWith("/inventory")) return routeLabels["/inventory"];
  // Same for the audit feeds.
  if (pathname.startsWith("/activity-logs/participants"))
    return routeLabels["/activity-logs/participants"];
  if (pathname.startsWith("/activity-logs")) return routeLabels["/activity-logs"];
  if (pathname.startsWith("/customers")) return routeLabels["/customers"];
  if (pathname.startsWith("/reviews")) return routeLabels["/reviews"];
  if (pathname.startsWith("/settings")) return routeLabels["/settings"];
  if (pathname === "/cubexo-warranty" || pathname.startsWith("/cubexo-warranty/")) {
    return routeLabels[pathname] ?? routeLabels["/cubexo-warranty"];
  }
  for (const route of ["/brands", "/announcement-bar", "/mega-menu", "/dealer-enquiries", "/warranty-registrations", "/pre-orders"]) {
    if (pathname.startsWith(route)) return routeLabels[route];
  }
  return routeLabels["/dashboard"];
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { sessionStatus, signOut, user } = useAdminAuth();
  const [mobileDrawerPath, setMobileDrawerPath] = useState<string | null>(null);
  const mobileOpen = mobileDrawerPath === pathname;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    if (sessionStatus === "unauthenticated") {
      router.replace("/login");
    }
  }, [router, sessionStatus]);

  if (sessionStatus === "loading") {
    return (
      <div className="admin-shell relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 text-ink-soft">
        <div className="admin-wallpaper" aria-hidden="true" />
        <div className="admin-glass-strong admin-page-enter rounded-[22px] px-6 py-5 text-sm">
          Checking admin session...
        </div>
      </div>
    );
  }

  if (sessionStatus === "unauthenticated") {
    return (
      <div className="admin-shell relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 text-ink-soft">
        <div className="admin-wallpaper" aria-hidden="true" />
        <div className="admin-glass-strong admin-page-enter rounded-[22px] px-6 py-5 text-sm">
          Access denied. Redirecting to login...
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell relative isolate h-dvh overflow-hidden text-ink">
      <div className="admin-wallpaper" aria-hidden="true" />
      <AdminSidebar
        mobileOpen={mobileOpen}
        user={user}
        onClose={() => setMobileDrawerPath(null)}
        onLogout={async () => {
          await signOut();
          router.replace("/login");
        }}
      />

      <div className="h-full min-w-0 lg:pl-[248px]">
        <div className="flex h-full min-h-0 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            <AdminHeader
              sectionLabel={getSectionLabel(pathname)}
              user={user}
              onMenuClick={() => setMobileDrawerPath(pathname)}
            />

            <main className="admin-page-enter min-w-0 px-4 pb-8 pt-4 sm:px-6 lg:px-8">
              {children}
            </main>
          </div>
        </div>
      </div>

      <AdminToaster />
    </div>
  );
}
