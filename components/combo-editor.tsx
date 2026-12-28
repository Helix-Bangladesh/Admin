"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { formatApiError } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { ComboForm } from "@/components/combo-form";
import { comboService } from "@/services/combo.service";
import {
  comboToFormValues,
  deriveComboSavings,
  emptyComboFormValues,
  formValuesToPayload,
  validateComboForm,
} from "@/lib/combo-form";
import type { Combo, ComboFormErrors, ComboFormValues } from "@/lib/types/combo";
import { slugify } from "@/lib/utils";
import { INVENTORY_QUERY_KEY } from "@/hooks/use-inventory";
import { ADMIN_DASHBOARD_SUMMARY_QUERY_KEY } from "@/hooks/use-dashboard";
import { addAdminToast } from "@/lib/admin-toast";
import {
  type ProductImageManagerHandle,
  type ProductImageManagerState,
} from "@/components/product-image-manager";

type ComboEditorProps = {
  mode: "create" | "edit";
  combo?: Combo;
};

export function ComboEditor({ mode, combo }: ComboEditorProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const imageManagerRef = useRef<ProductImageManagerHandle | null>(null);
  const submitLockRef = useRef(false);
  const isMountedRef = useRef(true);
  const [values, setValues] = useState<ComboFormValues>(() =>
    combo ? comboToFormValues(combo) : emptyComboFormValues(),
  );
  const [error, setError] = useState<string | null>(null);
  const [isHandlingSubmit, setIsHandlingSubmit] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ComboFormErrors>({});
  const [imageState, setImageState] = useState<ProductImageManagerState>({
    isProcessing: false,
    hasUploadErrors: false,
  });

  const comboId = combo?.id ?? null;

  const createMutation = useMutation({
    mutationFn: comboService.createCombo,
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: { id: string; data: ReturnType<typeof formValuesToPayload> }) =>
      comboService.updateCombo(payload.id, payload.data),
  });

  const isSubmitting = isHandlingSubmit || createMutation.isPending || updateMutation.isPending;

  const pageAction = useMemo(
    () => (
      <Button variant="outline" asChild>
        <Link href="/combos">Back to Combos</Link>
      </Button>
    ),
    [],
  );

  useEffect(() => {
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
    setFieldErrors({});

    try {
      if (imageState.isProcessing) {
        setError("Wait for image uploads to finish before saving.");
        return;
      }

      if (imageState.hasUploadErrors) {
        setError("Resolve the failed image uploads before saving.");
        return;
      }

      const validationErrors = validateComboForm(values);
      const firstError = Object.values(validationErrors).find(Boolean) ?? null;
      if (firstError) {
        setFieldErrors(validationErrors);
        setError(firstError);
        return;
      }

      const payload = formValuesToPayload(values);
      const listRoute = "/combos";
      const successMessage =
        mode === "create" ? "Combo created successfully" : "Combo updated successfully";

      if (mode === "create") {
        await createMutation.mutateAsync(payload);
        let cleanupErrors: string[] = [];
        try {
          const cleanupResult = await imageManagerRef.current?.commitSuccessfulSave();
          cleanupErrors = cleanupResult?.cleanupErrors ?? [];
        } catch (cleanupError) {
          console.warn("Combo image cleanup failed after create:", cleanupError);
        }
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["admin-combos"] }),
          queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY }),
        ]).catch((invalidateError) => {
          console.warn("Combo cache invalidation failed after create:", invalidateError);
        });
        if (cleanupErrors.length > 0) {
          console.warn("Combo image cleanup failed after create:", cleanupErrors);
        }
        addAdminToast(successMessage);
        router.push(listRoute);
        return;
      }

      if (!comboId) {
        setError("Combo ID is missing.");
        return;
      }

      await updateMutation.mutateAsync({ id: comboId, data: payload });
      let cleanupErrors: string[] = [];
      try {
        const cleanupResult = await imageManagerRef.current?.commitSuccessfulSave();
        cleanupErrors = cleanupResult?.cleanupErrors ?? [];
      } catch (cleanupError) {
        console.warn("Combo image cleanup failed after update:", cleanupError);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-combos"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-combo", comboId] }),
        queryClient.invalidateQueries({ queryKey: INVENTORY_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_SUMMARY_QUERY_KEY }),
      ]).catch((invalidateError) => {
        console.warn("Combo cache invalidation failed after update:", invalidateError);
      });
      if (cleanupErrors.length > 0) {
        console.warn("Combo image cleanup failed after update:", cleanupErrors);
      }
      addAdminToast(successMessage);
      router.push(listRoute);
    } catch (requestError) {
      const message = formatApiError(requestError, "Unable to save the combo.");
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
            {mode === "create" ? "Add Combo" : "Edit Combo"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "create"
              ? "Create a new bundle using the existing combo model."
              : "Update the selected bundle using the existing combo model."}
          </p>
        </div>
        {pageAction}
      </div>

      <ComboForm
        values={values}
        fieldErrors={fieldErrors}
        onChange={(field, value) => {
          setValues((current) => {
            if (field === "title" && typeof value === "string") {
              const nextTitle = value;
              const nextValues = {
                ...current,
                title: nextTitle,
                slug: slugify(nextTitle),
              };

              return {
                ...nextValues,
                savings: deriveComboSavings({
                  ...nextValues,
                  [field]: value,
                } as ComboFormValues),
              };
            }

            const nextValues = { ...current, [field]: value } as ComboFormValues;
            return {
              ...nextValues,
              savings:
                field === "price" || field === "compareAtPrice"
                  ? deriveComboSavings(nextValues)
                  : current.savings,
            };
          });

          if (error) setError(null);
          if (fieldErrors[field]) {
            setFieldErrors((current) => ({ ...current, [field]: undefined }));
          }
        }}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        isMediaProcessing={imageState.isProcessing}
        hasMediaErrors={imageState.hasUploadErrors}
        submitLabel={mode === "create" ? "Create Combo" : "Save Changes"}
        error={error}
        onCancel={() => router.push("/combos")}
        imageManagerRef={imageManagerRef}
        onImageStateChange={setImageState}
      />
    </div>
  );
}
