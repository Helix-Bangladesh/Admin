import type { AdminNavItem } from "./types/admin";

export const adminNavItems: AdminNavItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Products", href: "/products" },
  { label: "Blog", href: "/blog" },
  { label: "Campaigns", href: "/campaigns" },
  { label: "Coupons", href: "/coupons" },
  { label: "Announcement Bar", href: "/announcement-bar" },
  { label: "Just Dropped", href: "/just-dropped" },
  { label: "Hero Slider", href: "/hero-slides" },
  { label: "Promise Bar", href: "/home-promise-bar" },
  { label: "Categories", href: "/categories" },
  { label: "Category Banners", href: "/category-banners" },
  { label: "Mega Menu", href: "/mega-menu" },
  { label: "Orders", href: "/orders" },
  {
    label: "Inventory",
    href: "/inventory",
    children: [
      { label: "Stock Levels", href: "/inventory" },
      { label: "Ledger & History", href: "/inventory/ledger" },
    ],
  },
  { label: "Customers", href: "/customers" },
  { label: "Dealer Enquiries", href: "/dealer-enquiries" },
  {
    label: "CUBEXO WARRANTY",
    href: "/cubexo-warranty",
    children: [
      { label: "Overview", href: "/cubexo-warranty" },
      { label: "All Registrations", href: "/cubexo-warranty/registrations" },
      { label: "Active", href: "/cubexo-warranty/active" },
      { label: "Expired", href: "/cubexo-warranty/expired" },
      { label: "Products", href: "/cubexo-warranty/products" },
      { label: "Serial Numbers", href: "/cubexo-warranty/serials" },
    ],
  },
  { label: "Warranty Registrations", href: "/warranty-registrations" },
  { label: "Pre-orders", href: "/pre-orders" },
  { label: "Reviews", href: "/reviews" },
  {
    label: "Activity Logs",
    href: "/activity-logs",
    children: [
      { label: "Admin Activity", href: "/activity-logs" },
      { label: "Participant Activity", href: "/activity-logs/participants" },
    ],
  },
  { label: "Settings", href: "/settings" },
];
