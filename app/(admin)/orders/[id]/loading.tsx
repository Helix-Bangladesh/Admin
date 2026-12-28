import { AdminPage } from "@/components/admin-ui";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/skeletons";

/** One order's detail: the summary and the item list. */
export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton action={false} />
      <FormSkeleton fields={6} columns={2} />
      <FormSkeleton fields={4} />
    </AdminPage>
  );
}
