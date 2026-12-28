"use client";

import axios from "axios";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { ComboEditor } from "@/components/combo-editor";
import { Card, CardContent } from "@/components/ui/card";
import { useCombo } from "@/hooks/use-combos";

export default function EditComboPage() {
  const params = useParams<{ id: string }>();
  const comboId = params?.id ?? "";
  const { data: combo, isLoading, isError, error } = useCombo(comboId);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="px-5 py-10 text-sm text-muted-foreground">
          Loading combo...
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;

    if (status === 404) {
      return (
        <EmptyState
          title="Combo not found"
          description="The requested combo could not be found in the catalog."
        />
      );
    }

    return (
      <EmptyState
        title="Unable to load combo"
        description={error.message || "The combo API returned an error."}
      />
    );
  }

  if (!combo) {
    return (
      <EmptyState
        title="Combo not found"
        description="The requested combo could not be found in the catalog."
      />
    );
  }

  return <ComboEditor key={combo.id} mode="edit" combo={combo} />;
}
