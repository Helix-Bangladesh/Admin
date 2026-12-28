import { AdminPage } from "@/components/admin-ui";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/skeletons";

/** Two panes: the tab list on the left, the column editor on the right. */
export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton />
      <FormSkeleton fields={8} columns={2} />
    </AdminPage>
  );
}
