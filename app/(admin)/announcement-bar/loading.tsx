import { AdminPage } from "@/components/admin-ui";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton />
      <FormSkeleton fields={5} columns={2} />
    </AdminPage>
  );
}
