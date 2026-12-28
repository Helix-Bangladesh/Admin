# Toocki Bangladesh Admin — Project Memory

Admin portal for the **Toocki Bangladesh** mobile accessories store. Copied from an earlier skincare store and **not deployed yet**: notes below about skincare, hosting, domains or local paths describe the old setup. Talks to the `backend` API.

## Tech Stack
- **Next.js 16.5.1** (App Router) + **React 19.2.8** + TypeScript 5
- **Tailwind CSS v4** via `@tailwindcss/postcss` (CSS-first config in `app/globals.css`)
- **shadcn-style UI** (`components/ui/`) built on **Radix UI** + `class-variance-authority`, `clsx`, `tailwind-merge`
- **lucide-react** for icons
- **TanStack React Query v5** for data fetching; **axios** for HTTP

> ⚠️ This is **Next.js 16** — APIs/conventions may differ from training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code (see `AGENTS.md`).

## Commands
- `npm run dev` — dev server (default http://localhost:3000)
- `npm run build` / `npm run start`
- `npm run lint` — eslint

## Structure
```
app/
├── (admin)/                  # protected admin pages
│   ├── layout.tsx            # AdminShell + auth guard (redirects to /login)
│   ├── dashboard/  combos/  customers/  inventory/
│   ├── orders/     products/ reviews/    settings/
├── (auth)/login/             # sign-in page
├── layout.tsx  page.tsx  providers.tsx  globals.css
components/                   # admin-header, admin-sidebar, combo-editor, product-editor,
                              # stat-card, status-badge, stock-dialog, confirm-dialog, ...
├── ui/                       # badge, button, card, input, table
hooks/                        # use-combos, use-customers, use-dashboard, use-inventory,
                              # use-orders, use-products   (React Query hooks)
lib/
├── admin-auth.tsx            # AdminAuthProvider + useAdminAuth (session context)
├── api.ts                    # axios instance + authApi (login/me/logout)
├── navigation.ts             # adminNavItems
├── combo-form.ts  product-form.ts  inventory.ts  utils.ts
├── types/                    # admin, auth, combo, customer, order, product, admin-dashboard
services/                     # combo.service, customer.service, dashboard.service,
                              # order.service, product.service
```

## Auth & Session (`lib/admin-auth.tsx`)
- Token stored in `localStorage` under key **`toocki_admin_token`**; axios interceptor sends it as `Authorization: Bearer <token>`.
- Session states: `loading | admin | customer | unauthenticated`.
  - `admin` → access granted; `customer` (logged in but not admin) and `unauthenticated` → redirected to `/login`.
- API base URL: `process.env.NEXT_PUBLIC_API_URL` (falls back to `http://localhost:5000/api`).
- Login uses `POST /auth/login`; session restore uses `GET /auth/me`; logout `POST /auth/logout`.
- `app/page.tsx` redirects `/` → `/dashboard`.

## Admin Navigation
Dashboard, Products, Combos, Brands, Campaigns, Coupons, Announcement Bar, Hero Slider, Mega Menu, Orders, Inventory, Customers, Reviews, Activity Logs, Settings.
Adding an item needs the **three edits**: `lib/navigation.ts` (`adminNavItems`), `components/admin-sidebar.tsx` (`iconMap` + the `sections` array that decides placement), and `app/(admin)/layout.tsx` (`routeLabels` + `getSectionLabel`, or the header shows "Dashboard").

## Hero Slider (`app/(admin)/hero-slides/page.tsx`)
- List + inline form on one page: thumbnail, `#n` position, Active/Hidden badge, up/down reorder, active switch, Edit, Delete (`ConfirmDialog`).
- Form fields: **Banner Image** (uploaded through `components/image-upload-field.tsx`, which posts the raw file to `POST /api/media/images` with `assetType: 'hero-slide'` via `uploadMediaImage` — same service the product gallery and brand logo use), Target URL, Alt Text, Order, Is Active. There is no Image-URL text input any more; the uploader shows the preview and a Replace/Remove control.
- `assetType: 'hero-slide'` must stay in `services/media.service.ts` (admin union) and in the backend's `MEDIA_ASSET_TYPES` + `MEDIA_FOLDER_BY_TYPE` / `MEDIA_FILENAME_PREFIX_BY_TYPE` (both exhaustive `Record<MediaAssetType, …>`, so a missing entry is a compile error).
- Previews use a plain `<img>` (with an eslint-disable line) because these URLs are admin-supplied and `next/image` has no `remotePatterns` entry to satisfy.
- Data: `services/hero-slide.service.ts` + `hooks/use-hero-slides.ts` (optimistic toggle and reorder).

## Theme (Tailwind v4, `app/globals.css`)
Warm neutral palette defined as CSS vars on `:root` and mapped via `@theme inline`:
`--background: #fbfaf7`, `--foreground: #1f1b17`, `--primary: #2f2721`, `--accent: #c8b8a2`, `--border: #e7dfd4`, `--card: #fffdfa`, `--muted: #f3eee7`, `--muted-foreground: #6b645b`, `--ring: #c8b8a2`.
Fonts: Geist Sans / Geist Mono (via `next/font`).

## Product editor
- The old skin type / skin concern fields were removed everywhere (backend model, schemas, filters, admin form and types). Old records that still hold them just ignore them.
- The full **Ingredients** textarea was removed from the form and its payload. The field survives in the model for legacy rows; an admin edit omits it, so the stored value is preserved.
- **Key Ingredients** are an ordered, name-only list (**required**, at least one; max 5) with add/edit/remove and up/down reordering. The old per-ingredient description (`benefit`) was removed; "+ Add Ingredient" is disabled at 5 and a `3/5` counter shows the remaining room.

## Key APIs used
- `GET/POST/PUT/DELETE /api/products` — public GET, admin-only mutations
- `GET/POST/PUT/DELETE /api/combos` — public GET, admin-only mutations
- `GET /api/admin/dashboard/summary`
- `GET /api/admin/orders`, `GET /api/admin/customers`

## Toocki: specifications (December 2026)
The product `ingredients` field now holds specifications (one per line, max 1000 chars). The admin product form edits it as "Specifications"; the shop shows it under "See Specifications".

## Toocki changes
- Product form is for mobile accessories: Specifications (`ingredients`), Key Features (`keyIngredients`), User Manual (`howToUse`), Capacity / Size (`volume`).
- `app/(admin)/dealer-enquiries/` lists dealer enquiries.
- `app/(admin)/warranty-registrations/` lists warranty registrations.
