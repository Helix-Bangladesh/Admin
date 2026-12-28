import { AdminPage } from "@/components/admin-ui";
import { PageHeaderSkeleton, StatGridSkeleton, TableSkeleton } from "@/components/skeletons";

/** Metrics first, then the two feed tables below them — the page's real order. */
export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton action={false} />
      <StatGridSkeleton count={4} />
      <TableSkeleton rows={5} columns={["w-32", "w-40", "w-24", "w-20"]} />
      <TableSkeleton rows={5} columns={["w-48", "w-32", "w-20"]} />
    </AdminPage>
  );
}
