import { AdminPage } from "@/components/admin-ui";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/skeletons";

/** A review's detail: the review, the product, the reply. */
export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton action={false} />
      <FormSkeleton fields={4} />
      <FormSkeleton fields={3} />
    </AdminPage>
  );
}
