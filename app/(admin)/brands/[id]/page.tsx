"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { AdminAlert, AdminPage } from "@/components/admin-ui";
import { BrandForm } from "@/components/brands/brand-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useBrand } from "@/hooks/use-brands";

export default function EditBrandPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const { data, isLoading, isError, error, refetch } = useBrand(id);

  return (
    <AdminPage>
      <PageHeader
        title={data ? data.name : "Edit brand"}
        description="Changes reach the storefront on the next request. The slug is left alone unless you type a new one."
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading the brand...
          </CardContent>
        </Card>
      ) : isError ? (
        <AdminAlert title="Unable to load this brand">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {error?.message || "The brand could not be loaded. It may have been deleted."}
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/brands">Back to brands</Link>
              </Button>
            </div>
          </div>
        </AdminAlert>
      ) : data ? (
        // Keyed on the id so switching brands remounts the form: without it, the
        // fields would keep the previous brand's values.
        <BrandForm key={data.id} initialBrand={data} />
      ) : null}
    </AdminPage>
  );
}
