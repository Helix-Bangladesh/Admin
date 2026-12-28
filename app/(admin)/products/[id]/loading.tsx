import { AdminPage } from "@/components/admin-ui";
import { FormSkeleton, PageHeaderSkeleton } from "@/components/skeletons";

/** The product editor: long, two columns, media block included. */
export default function Loading() {
  return (
    <AdminPage>
      <PageHeaderSkeleton action={false} />
      <FormSkeleton fields={10} columns={2} />
    </AdminPage>
  );
}
