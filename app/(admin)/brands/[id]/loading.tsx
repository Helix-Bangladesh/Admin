import { AdminPage } from "@/components/admin-ui";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/skeletons";

/** The edit form, which is a different shape from the segment's list. */
export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton action={false} />
      <FormSkeleton fields={6} />
    </AdminPage>
  );
}
