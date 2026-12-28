import { AdminPage } from "@/components/admin-ui";
import { PageHeaderSkeleton, TableSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton />
      <TableSkeleton rows={6} columns={["w-28", "w-24", "w-20", "w-20", "w-24", "w-24"]} />
    </AdminPage>
  );
}
