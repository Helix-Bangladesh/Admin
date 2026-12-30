"use client";

import { useState, type FormEvent } from "react";
import { Loader2, RefreshCw, Save } from "lucide-react";
import { AdminAlert, AdminField, AdminPage } from "@/components/admin-ui";
import { ImageUploadField } from "@/components/image-upload-field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  useHomePromiseBar,
  useUpdateHomePromiseBar,
} from "@/hooks/use-home-promise-bar";
import { formatApiError } from "@/lib/api-errors";
import type { HomePromiseBarSettings } from "@/lib/types/home-promise-bar";

export default function HomePromiseBarPage() {
  const { data, isLoading, isError, error, refetch } = useHomePromiseBar();

  return (
    <AdminPage>
      <PageHeader
        title="Promise Bar"
        description="The full-width strip directly below the homepage hero. Give desktops and phones their own artwork so each stays readable at the right height. Leave it off to use Helix's built-in promise bar."
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center gap-2 text-sm text-ink-soft">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading the promise bar...
          </CardContent>
        </Card>
      ) : isError ? (
        <AdminAlert title="Unable to load the promise bar">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error?.message || "The promise-bar API returned an error."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Retry
            </Button>
          </div>
        </AdminAlert>
      ) : data ? (
        <HomePromiseBarForm initialSettings={data} />
      ) : (
        <AdminAlert title="Unable to load the promise bar">
          The promise-bar API returned an empty response.
        </AdminAlert>
      )}
    </AdminPage>
  );
}

function HomePromiseBarForm({ initialSettings }: { initialSettings: HomePromiseBarSettings }) {
  const updateSettings = useUpdateHomePromiseBar();
  const [imageUrl, setImageUrl] = useState(initialSettings.imageUrl ?? "");
  const [mobileImageUrl, setMobileImageUrl] = useState(
    initialSettings.mobileImageUrl ?? initialSettings.imageUrl ?? ""
  );
  const [altText, setAltText] = useState(initialSettings.altText ?? "");
  const [enabled, setEnabled] = useState(initialSettings.enabled);
  const [isUploading, setIsUploading] = useState(false);
  const [status, setStatus] = useState<{ tone: "success" | "danger"; message: string } | null>(null);

  const hasImage = imageUrl.trim().length > 0;
  const validationError = enabled && !hasImage
    ? "Upload a desktop strip image before enabling the bar, or switch the bar off."
    : null;

  function handleImageChange(url: string) {
    setImageUrl(url);
    setEnabled(Boolean(url.trim()));
    setStatus(null);
  }

  function handleMobileImageChange(url: string) {
    setMobileImageUrl(url);
    if (url.trim() && imageUrl.trim()) setEnabled(true);
    setStatus(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (validationError || isUploading) return;

    setStatus(null);

    try {
      await updateSettings.mutateAsync({
        enabled,
        imageUrl: imageUrl.trim(),
        mobileImageUrl: mobileImageUrl.trim(),
        altText: altText.trim(),
      });
      setStatus({
        tone: "success",
        message: "Saved. The storefront picks this up within a minute.",
      });
    } catch (requestError) {
      setStatus({
        tone: "danger",
        message: formatApiError(requestError, "Unable to save the promise bar."),
      });
    }
  }

  return (
    <Card>
      <CardContent className="space-y-5">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-ink-soft">
            Homepage strip
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Upload a wide JPEG, PNG or WebP for each screen. The desktop artwork is shown at
            1024px and wider; phones and tablets use the mobile artwork, or reuse the desktop one
            when no mobile image is set.
          </p>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">Desktop strip image</label>
              <ImageUploadField
                value={imageUrl}
                onChange={handleImageChange}
                assetType="home-promise"
                uploadLabel="Upload desktop image"
                replaceLabel="Replace desktop image"
                previewClassName="aspect-[1500/29] w-full"
                previewImageClassName="object-contain"
                helpText="Wide and slim, around 1500 × 29 px (roughly 52:1). This spans the bar on laptops and desktops. Uploading switches the strip on automatically."
                onUploadingChange={setIsUploading}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-ink">Mobile strip image</label>
              <ImageUploadField
                value={mobileImageUrl}
                onChange={handleMobileImageChange}
                assetType="home-promise"
                uploadLabel="Upload mobile image"
                replaceLabel="Replace mobile image"
                previewClassName="aspect-[1400/73] w-full"
                previewImageClassName="object-contain"
                helpText="Shorter and bolder, around 1400 × 73 px (roughly 19:1). Shown below 1024px. Leave it empty to reuse the desktop artwork on phones."
                onUploadingChange={setIsUploading}
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <AdminField label="Alt text">
              <Input
                value={altText}
                onChange={(event) => setAltText(event.target.value)}
                placeholder="0% EMI on UPI — Powered by snapmint, IndusInd Bank..."
                maxLength={200}
              />
              <p className="text-xs leading-5 text-ink-soft">
                Describe the offers or promises in the strip for screen readers and search engines.
              </p>
            </AdminField>

            <div className="space-y-2">
              <span className="text-sm font-medium text-ink">Visibility</span>
              <label className="flex min-h-10 items-center gap-2 text-sm text-ink-soft">
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={!hasImage}
                  onChange={(event) => setEnabled(event.target.checked)}
                />
                Show the uploaded strip below the hero
              </label>
              <p className="text-xs leading-5 text-ink-soft">
                When off, or when no desktop image is uploaded, the built-in Helix promise bar is
                shown instead.
              </p>
            </div>
          </div>

          {validationError ? (
            <p className="text-xs leading-5 text-accent-dark" role="alert">
              {validationError}
            </p>
          ) : null}

          {status ? <AdminAlert tone={status.tone}>{status.message}</AdminAlert> : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={updateSettings.isPending || isUploading || Boolean(validationError)}>
              {updateSettings.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Save className="h-4 w-4" aria-hidden />
              )}
              Save changes
            </Button>
            {isUploading ? (
              <span className="text-xs text-ink-soft">Wait for the upload to finish before saving.</span>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
