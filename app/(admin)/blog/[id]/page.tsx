"use client";

import { useParams } from "next/navigation";
import { AdminPage } from "@/components/admin-ui";
import { BlogEditor } from "@/components/blog-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { useBlogPost } from "@/hooks/use-blog";

export default function EditBlogPage() {
  const { id } = useParams<{ id: string }>();
  const { data: post, isLoading, isError } = useBlogPost(id);

  return (
    <AdminPage>
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-1/3 rounded-lg" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : isError || !post ? (
        <div className="rounded-xl border border-border bg-surface py-16 text-center text-sm text-muted-foreground">
          Could not load this article. It may have been deleted.
        </div>
      ) : (
        <BlogEditor mode="edit" post={post} />
      )}
    </AdminPage>
  );
}
