"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { formatApiError } from "@/lib/api-errors";
import { productService } from "@/services/product.service";
import { ProductForm } from "@/components/product-form";
import {
  emptyProductFormValues,
  formValuesToPayload,
  productToFormValues,
  validateProductForm,
} from "@/lib/product-form";
import { slugify } from "@/lib/utils";
import type { Product, ProductFormValues } from "@/lib/types/product";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { INVENTORY_QUERY_KEY } from "@/hooks/use-inventory";
import { ADMIN_DASHBOARD_SUMMARY_QUERY_KEY } from "@/hooks/use-dashboard";
import { addAdminToast } from "@/lib/admin-toast";
import {
  type ProductImageManagerHandle,
  type ProductImageManagerState,
} from "@/components/product-image-manager";

type ProductEditorProps = {
  mode: "create" | "edit";
  product?: Product;
};

export function ProductEditor({ mode, product }: ProductEditorProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const imageManagerRef = useRef<ProductImageManagerHandle | null>(null);
  const submitLockRef = useRef(false);
  const isMountedRef = useRef(true);
  const [values, setValues] = useState<ProductFormValues>(() =>
    product ? productToFormValues(product) : emptyProductFormValues(),
  );
  const [error, setError] = useState<string | null>(null);
  const [isHandlingSubmit, setIsHandlingSubmit] = useState(false);
  const [imageState, setImageState] = useState<ProductImageManagerState>({
    isProcessing: false,
    hasUploadErrors: false,
  });

  const productId = product?.id ?? null;

  const createMutation = useMutation({
    mutationFn: productService.createProduct,
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: { id: string; data: ReturnType<typeof formValuesToPayload> }) =>
      productService.updateProduct(payload.id, payload.data),
  });

  const isSaving = isHandlingSubmit || createMutation.isPending || updateMutation.isPending;

  const pageAction = useMemo(
    () => (
      <Button variant="outline" asChild>
        <Link href="/products">Back to Products</Link>
      </Button>
    ),
    [],
  );

  useEffect(() => {
    // Strict Mode runs mount → cleanup → mount in development. Re-marking it
    // mounted here is what keeps a client-side validation error from leaving the
    // Save button stuck on "Saving..." forever after the cleanup set it to false.
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLockRef.current) {
      return;
    }

    submitLockRef.current = true;
    setIsHandlingSubmit(true);
    setError(null);

    try {
      if (imageState.isProcessing) {
        setError("Wait for image uploads to finish before saving.");
        return;
      }

      if (imageState.hasUploadErrors) {
        setError("Resolve the failed image uploads before saving.");
        return;
      }

      const validationErrors = validateProductForm(values);
      if (validationErrors.length > 0) {
        // ALL of them, not just the first. Eight more fields became required, so
        // reporting one per attempt would mean eight save-and-retry rounds before the
        // form even reached the network. `ProductForm` renders this with
        // `whitespace-pre-line`, so the newlines below become a list.
        setError(validationErrors.map((message) => `• ${message}`).join("\n"));
        return;
      }

      const payload = formValuesToPayload(values);
      const listRoute = "/products";
      const successMessage =
        mode === "create" ? "Product created successfully" : "Product updated successfully";

      if (mode === "create") {
        const createdProduct = await createMutation.mutateAsync(payload);

        // The product is already persisted at this point. Image cleanup and cache
        // refreshes must not keep the form in "Saving...": a slow ImageKit delete
        // or a failing refetch can take seconds, and neither changes the save
        // result. Both are started here so navigation cannot cancel their work.
        void imageManagerRef.current
          ?.commitSuccessfulSave()
          .then(({ cleanupErrors }) => {
            if (cleanupErrors.length > 0) {
              console.warn("Product image cleanup failed after create:", cleanupErrors);
            }
          })
          .catch((cleanupError) => {
            console.warn("Product image cleanup failed after create:", cleanupError);
          });
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
          queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY }),
        ]).catch((invalidateError) => {
          console.warn("Product cache invalidation failed after create:", invalidateError);
        });
        addAdminToast(successMessage);
        // Continue to the existing edit flow so the Cross-sell section (which
        // requires a persisted product id) is immediately available.
        router.push(createdProduct?.id ? `/products/${createdProduct.id}` : listRoute);
        return;
      }

      if (!productId) {
        setError("Product ID is missing.");
        return;
      }

      await updateMutation.mutateAsync({ id: productId, data: payload });

      // Background work, deliberately not awaited: see the create branch above.
      void imageManagerRef.current
        ?.commitSuccessfulSave()
        .then(({ cleanupErrors }) => {
          if (cleanupErrors.length > 0) {
            console.warn("Product image cleanup failed after update:", cleanupErrors);
          }
        })
        .catch((cleanupError) => {
          console.warn("Product image cleanup failed after update:", cleanupError);
        });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-product", productId] }),
        queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY }),
      ]).catch((invalidateError) => {
        console.warn("Product cache invalidation failed after update:", invalidateError);
      });
      addAdminToast(successMessage);
      router.push(listRoute);
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to save the product.");
      setError(message);
    } finally {
      submitLockRef.current = false;
      if (isMountedRef.current) {
        setIsHandlingSubmit(false);
      }
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {mode === "create" ? "Add Product" : "Edit Product"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "create"
              ? "Create a new catalog item using the existing product model."
              : "Update the selected product using the existing product model."}
          </p>
        </div>
        {pageAction}
      </div>

      <ProductForm
        values={values}
        onChange={(field, value) => {
          setValues((current) => {
            if (field === "title" && typeof value === "string") {
              const nextTitle = value;
              return {
                ...current,
                title: nextTitle,
                slug: slugify(nextTitle),
              };
            }

            return { ...current, [field]: value };
          });
          if (error) setError(null);
        }}
        onSubmit={handleSubmit}
        isSaving={isSaving}
        isMediaProcessing={imageState.isProcessing}
        hasMediaErrors={imageState.hasUploadErrors}
        submitLabel={mode === "create" ? "Create Product" : "Save Changes"}
        error={error}
        onCancel={() => router.push("/products")}
        imageManagerRef={imageManagerRef}
        onImageStateChange={setImageState}
        currentProductId={productId}
      />
    </div>
  );
}
