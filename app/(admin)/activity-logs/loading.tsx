import { AdminPage } from "@/components/admin-ui";
import { ListRowsSkeleton, PageHeaderSkeleton } from "@/components/skeletons";

/** Shown while this segment loads, in both the admin and participant feeds. */
export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton />
      <ListRowsSkeleton rows={8} />
    </AdminPage>
  );
}
