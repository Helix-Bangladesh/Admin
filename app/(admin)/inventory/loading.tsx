import { AdminPage } from "@/components/admin-ui";
import { PageHeaderSkeleton, StatGridSkeleton, TableSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton />
      <StatGridSkeleton count={4} />
      <TableSkeleton
        rows={8}
        columns={["w-40", "w-24", "w-20", "w-20", "w-24", "w-24"]}
        thumbnail
      />
    </AdminPage>
  );
}
