"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw } from "lucide-react";
import { AdminPage } from "@/components/admin-ui";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  useBlogPosts,
  useDeleteBlogPost,
  useSetBlogPostStatus,
} from "@/hooks/use-blog";
import { formatApiError } from "@/lib/api-errors";
import { addAdminToast } from "@/lib/admin-toast";
import type { BlogPostSummary } from "@/lib/types/blog";

function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-GB");
}

export default function BlogPage() {
  const { data: posts, isLoading, isError, refetch } = useBlogPosts();
  const setStatus = useSetBlogPostStatus();
  const remove = useDeleteBlogPost();
  const [pendingDelete, setPendingDelete] = useState<BlogPostSummary | null>(null);

  return (
    <AdminPage>
      <PageHeader
        title="Blog"
        description="Write and publish articles. Drafts are only visible in the admin; published articles appear on the storefront blog."
        action={
          <Button asChild>
            <Link href="/blog/new">
              <Plus className="h-4 w-4" />
              New Article
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="mt-6 space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface py-16 text-center">
          <p className="text-sm text-muted-foreground">Could not load articles.</p>
          <Button variant="outline" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      ) : !posts || posts.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No articles yet. Write your first article to get started.
          </p>
          <Button asChild>
            <Link href="/blog/new">
              <Plus className="h-4 w-4" />
              New Article
            </Link>
          </Button>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {posts.map((post) => (
              <li
                key={post.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/blog/${post.id}`}
                      className="min-w-0 truncate text-sm font-medium text-foreground transition-colors hover:text-primary"
                    >
                      {post.title}
                    </Link>
                    <Badge
                      className={
                        post.status === "published"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }
                    >
                      {post.status}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {post.category} · {post.author} · Updated {formatDate(post.updatedAt)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/blog/${post.id}`}>Edit</Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={setStatus.isPending}
                    onClick={() => {
                      setStatus.mutate(
                        {
                          id: post.id,
                          payload: { status: post.status === "published" ? "draft" : "published" },
                        },
                        {
                          onSuccess: (updated) => {
                            addAdminToast(
                              updated.status === "published"
                                ? "Article published"
                                : "Article unpublished",
                            );
                          },
                          onError: (requestError) => {
                            addAdminToast(
                              formatApiError(requestError, "Could not update the article."),
                              "error",
                            );
                          },
                        },
                      );
                    }}
                  >
                    {post.status === "published" ? "Unpublish" : "Publish"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => setPendingDelete(post)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete article?"
        description={`"${pendingDelete?.title ?? ""}" will be removed permanently. This cannot be undone.`}
        confirmLabel="Delete"
        confirmVariant="destructive"
        isLoading={remove.isPending}
        loadingLabel="Deleting…"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          remove.mutate(pendingDelete.id, {
            onSuccess: () => {
              addAdminToast("Article deleted");
              setPendingDelete(null);
            },
            onError: (requestError) => {
              addAdminToast(formatApiError(requestError, "Could not delete the article."), "error");
              setPendingDelete(null);
            },
          });
        }}
      />
    </AdminPage>
  );
}
