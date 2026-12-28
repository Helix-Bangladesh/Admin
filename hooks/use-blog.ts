"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { blogService } from "@/services/blog.service";
import type {
  BlogPost,
  BlogPostPayload,
  BlogPostStatusPayload,
  BlogPostUpdatePayload,
} from "@/lib/types/blog";

export const BLOG_POSTS_QUERY_KEY = ["admin-blog-posts"] as const;

export function useBlogPosts() {
  return useQuery({
    queryKey: BLOG_POSTS_QUERY_KEY,
    queryFn: () => blogService.list(),
    retry: 1,
  });
}

/** One article, for the edit page. */
export function useBlogPost(id: string | undefined) {
  return useQuery<BlogPost, Error>({
    queryKey: ["admin-blog-post", id ?? ""],
    queryFn: () => blogService.get(id as string),
    enabled: Boolean(id),
    retry: 1,
  });
}

export function useCreateBlogPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: BlogPostPayload) => blogService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: BLOG_POSTS_QUERY_KEY });
    },
  });
}

export function useUpdateBlogPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: BlogPostUpdatePayload }) =>
      blogService.update(id, payload),
    onSettled: async (_data, _error, variables) => {
      await queryClient.invalidateQueries({ queryKey: BLOG_POSTS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["admin-blog-post", variables.id] });
    },
  });
}

export function useSetBlogPostStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: BlogPostStatusPayload }) =>
      blogService.setStatus(id, payload),
    onSettled: async (_data, _error, variables) => {
      await queryClient.invalidateQueries({ queryKey: BLOG_POSTS_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["admin-blog-post", variables.id] });
    },
  });
}

export function useDeleteBlogPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => blogService.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: BLOG_POSTS_QUERY_KEY });
    },
  });
}
