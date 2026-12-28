import { AdminPage } from "@/components/admin-ui";
import { ListRowsSkeleton, PageHeaderSkeleton } from "@/components/skeletons";

/** The stock ledger: a list of movements, not a table. */
export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton />
      <ListRowsSkeleton rows={8} />
    </AdminPage>
  );
}
