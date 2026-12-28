"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageOff, Loader2, Upload } from "lucide-react";
import { AdminAlert, AdminField } from "@/components/admin-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCreateBrand, useUpdateBrand } from "@/hooks/use-brands";
import { addAdminToast } from "@/lib/admin-toast";
import { formatApiError } from "@/lib/api-errors";
import { brandSlugFromName } from "@/lib/brand-slug";
import { uploadMediaImage } from "@/services/media.service";
import type { Brand, BrandInput } from "@/lib/types/brand";

/**
 * The create/edit form, shared by `/brands/new` and `/brands/[id]`.
 *
 * Fields are exactly the six the API accepts a client to set. Three omissions
 * are deliberate and load-bearing:
 *
 *   - **`slug` is displayed but never sent.** It belongs to the API, which derives
 *     it from the name, so the form shows what the API will produce (via
 *     `brandSlugFromName`, a mirror of the server's rule) in a read-only field and
 *     omits the key from the payload entirely. A field the user cannot type in
 *     cannot disagree with the server; one they *can* type in silently rewrites a
 *     stable handle.
 *   - **`logoWidth` / `logoHeight` are absent**, not hidden. The API returns them
 *     (ImageKit measures an uploaded SVG — 24×24 for a `viewBox="0 0 24 24"` file)
 *     and this component IGNORES them: nothing reads, renders or sends them,
 *     because the storefront sizes logos from CSS. A hidden input would still send
 *     them; there is no input at all.
 *   - **SVG sanitisation is not duplicated here.** The backend refuses
 *     `<script>`, `on*=` handlers, `javascript:` and `<foreignObject>` on upload;
 *     re-implementing that check client-side would give two rules to keep in step
 *     and a false sense of safety, since the client is not the authority.
 */

/** The backend's ceiling for `POST /api/media/images` (multer). */
const MAX_LOGO_BYTES = 8 * 1024 * 1024;

/** Mirrors `MAX_BRAND_LOGO_ALT_LENGTH` in the backend model — not 200. */
const MAX_LOGO_ALT_LENGTH = 160;

/**
 * Mirrors `MAX_BRAND_NAME_LENGTH`.
 *
 * There is no slug ceiling here, and that is not an oversight: a slug is the name
 * with some characters dropped and some runs collapsed, so it can never be longer
 * than the name. 80 is comfortably under `MAX_BRAND_SLUG_LENGTH` (100), which means
 * the server's slug limit is unreachable from this field.
 */
const MAX_NAME_LENGTH = 80;

type BrandFormState = {
  name: string;
  logoUrl: string;
  logoAlt: string;
  showInNavbar: boolean;
  showInMarquee: boolean;
  visible: boolean;
};

const toFormState = (brand?: Brand): BrandFormState => ({
  name: brand?.name ?? "",
  logoUrl: brand?.logoUrl ?? "",
  logoAlt: brand?.logoAlt ?? "",
  showInNavbar: brand?.showInNavbar ?? true,
  showInMarquee: brand?.showInMarquee ?? false,
  visible: brand?.visible ?? true,
});

export function BrandForm({ initialBrand }: { initialBrand?: Brand }) {
  const router = useRouter();
  const createBrand = useCreateBrand();
  const updateBrand = useUpdateBrand();

  const [form, setForm] = useState<BrandFormState>(() => toFormState(initialBrand));
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The picker is a hidden input opened by the button below. Wrapping the input in
  // a `<label>` styled with `asChild` is the neater idiom, but `Button.asChild`
  // forwards `disabled` to its child and a `<label>` has no such attribute — React
  // warns on every render.
  const logoInputRef = useRef<HTMLInputElement>(null);

  const isEdit = Boolean(initialBrand);
  const isSaving = createBrand.isPending || updateBrand.isPending;

  /**
   * What the read-only slug field shows.
   *
   * On create that is what the API will derive from the typed name. On an existing
   * brand it is what is already stored, NOT a live function of the name: the API
   * does not re-derive a slug on rename, so showing `brandSlugFromName(form.name)`
   * here would display a value that saving would never produce.
   */
  const slugPreview = initialBrand ? initialBrand.slug : brandSlugFromName(form.name);

  function update(patch: Partial<BrandFormState>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  /**
   * The upload, following the campaign form's inline picker: the **raw file** goes
   * straight to the shared `uploadMediaImage`, with no `optimizeImageFile` step.
   *
   * That is not a shortcut. The optimiser is raster-only by construction —
   * `OptimizedImageMimeType` is `image/jpeg | image/png | image/webp`, sniffed
   * from magic bytes and re-encoded through a canvas — so it cannot accept an SVG,
   * which is the one format a brand logo needs. The `accept` below is therefore
   * wider than the product uploader's, and only here.
   */
  async function handleLogoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    // Reset first: picking the same file twice in a row does not fire `change` otherwise.
    event.target.value = "";
    setError(null);

    if (!file) {
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setError("Logos must be 8MB or smaller.");
      return;
    }

    setIsUploading(true);

    try {
      const uploaded = await uploadMediaImage(file, "brand-logo");

      // `uploaded.width` / `uploaded.height` are intentionally not read: see the
      // note at the top of this file.
      update({ logoUrl: uploaded.url ?? "" });
      addAdminToast("Logo uploaded");
    } catch (uploadError) {
      setError(formatApiError(uploadError, "The logo upload failed."));
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const name = form.name.trim();

    if (!name) {
      setError("A brand name is required.");
      return;
    }

    const payload: BrandInput = {
      name,
      // No `slug` key, ever. Absent means "derive it from the name" on create and
      // "leave it alone" on update — both of which are what the read-only field
      // above is showing. Sending `''` would instead ask the API to re-derive it,
      // which on a rename would rewrite a handle other things may already hold.
      // Sent even when blank: `''` is how a stored logo or alt text is CLEARED,
      // and the backend already reads `''` as "not supplied" on create.
      logoUrl: form.logoUrl.trim(),
      logoAlt: form.logoAlt.trim(),
      showInNavbar: form.showInNavbar,
      showInMarquee: form.showInMarquee,
      visible: form.visible,
    };

    try {
      if (initialBrand) {
        await updateBrand.mutateAsync({ id: initialBrand.id, payload });
        addAdminToast("Brand saved");
      } else {
        await createBrand.mutateAsync(payload);
        addAdminToast("Brand created");
      }

      router.push("/brands");
    } catch (submitError) {
      setError(formatApiError(submitError, "The brand could not be saved."));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? <AdminAlert title="Could not save the brand">{error}</AdminAlert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Brand</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <AdminField label="Name">
            <Input
              value={form.name}
              onChange={(event) => update({ name: event.target.value })}
              maxLength={MAX_NAME_LENGTH}
              placeholder="COSRX"
              required
            />
          </AdminField>

          <AdminField label="Slug">
            <Input
              value={slugPreview}
              readOnly
              placeholder="auto from name"
              className="cursor-not-allowed border-[#e8e8e5] bg-[#f7f7f5] text-[#55555b] focus:border-[#e8e8e5] focus:ring-0"
            />
            <p className="text-xs text-[#55555b]">
              {isEdit
                ? "Set from the name when this brand was created. Renaming does not change it — it is the stable handle for this brand."
                : "Generated from the name when you save. It is not editable."}
            </p>
          </AdminField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Logo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-xl border border-[#e8e8e5] bg-white px-2">
              {form.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- this app never uses next/image; see the list page's note
                <img
                  src={form.logoUrl}
                  alt=""
                  className="max-h-10 w-auto max-w-full object-contain"
                />
              ) : (
                <ImageOff className="h-5 w-5 text-[#97979d]" />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                onClick={() => logoInputRef.current?.click()}
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {isUploading ? "Uploading..." : form.logoUrl ? "Replace logo" : "Upload logo"}
              </Button>

              {/* The only `accept` in this app that names SVG: `brand-logo` is the one
                  asset type the backend stores as vector. */}
              <input
                ref={logoInputRef}
                type="file"
                className="hidden"
                disabled={isUploading}
                onChange={(event) => void handleLogoFile(event)}
                accept="image/svg+xml,image/png,image/jpeg,image/webp"
              />

              {form.logoUrl ? (
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => update({ logoUrl: "" })}
                >
                  Remove
                </Button>
              ) : null}
            </div>
          </div>

          <p className="text-xs leading-5 text-[#55555b]">
            SVG, PNG, JPEG or WebP, up to 8MB. SVGs are checked on the server — a file
            carrying a script, an event handler or a foreign object is refused.
          </p>

          <AdminField label="Alt text">
            <Input
              value={form.logoAlt}
              onChange={(event) => update({ logoAlt: event.target.value })}
              maxLength={MAX_LOGO_ALT_LENGTH}
              placeholder="COSRX logo"
            />
            <p className="text-xs text-[#55555b]">
              Used where the logo appears without the brand name beside it — the
              homepage marquee. Up to {MAX_LOGO_ALT_LENGTH} characters.
            </p>
          </AdminField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Where it appears</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#e5161d]"
              checked={form.showInNavbar}
              onChange={(event) => update({ showInNavbar: event.target.checked })}
            />
            Show in the navbar brand dropdown
          </label>

          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#e5161d]"
              checked={form.showInMarquee}
              onChange={(event) => update({ showInMarquee: event.target.checked })}
            />
            Show in the homepage logo marquee
          </label>

          {form.showInMarquee && !form.logoUrl ? (
            <p className="text-xs leading-5 text-[#b76e00]">
              The marquee renders logos only, so this brand is skipped until it has one.
            </p>
          ) : null}

          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#e5161d]"
              checked={form.visible}
              onChange={(event) => update({ visible: event.target.checked })}
            />
            Visible on the storefront
          </label>
          <p className="text-xs leading-5 text-[#55555b]">
            Turning this off hides the brand everywhere without deleting it.
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSaving || isUploading}>
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {isSaving ? "Saving..." : isEdit ? "Save changes" : "Create brand"}
        </Button>
        <Button variant="outline" type="button" asChild>
          <Link href="/brands">Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
