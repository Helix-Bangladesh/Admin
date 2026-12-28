"use client";

import axios from "axios";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { ProductEditor } from "@/components/product-editor";
import { Card, CardContent } from "@/components/ui/card";
import { useProduct } from "@/hooks/use-products";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const productId = params?.id ?? "";
  const { data: product, isLoading, isError, error } = useProduct(productId);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="px-5 py-10 text-sm text-muted-foreground">
          Loading product...
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;

    if (status === 404) {
      return (
        <EmptyState
          title="Product not found"
          description="The requested product could not be found in the catalog."
        />
      );
    }

    return (
      <EmptyState
        title="Unable to load product"
        description={error.message || "The product API returned an error."}
      />
    );
  }

  if (!product) {
    return (
      <EmptyState
        title="Product not found"
        description="The requested product could not be found in the catalog."
      />
    );
  }

  return <ProductEditor key={product.id} mode="edit" product={product} />;
}
