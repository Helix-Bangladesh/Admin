import { api } from "@/lib/api";
import type {
  BlogPost,
  BlogPostPayload,
  BlogPostResponse,
  BlogPostStatusPayload,
  BlogPostsResponse,
  BlogPostSummary,
  BlogPostUpdatePayload,
} from "@/lib/types/blog";

/**
 * The admin blog endpoints. Same shape as the brand service: an object over the
 * shared `api` instance that unwraps the response envelope.
 */
export const blogService = {
  async list(): Promise<BlogPostSummary[]> {
    const response = await api.get<BlogPostsResponse>("/admin/blog");
    return response.data.posts;
  },

  async get(id: string): Promise<BlogPost> {
    const response = await api.get<BlogPostResponse>(`/admin/blog/${id}`);
    return response.data.post;
  },

  async create(payload: BlogPostPayload): Promise<BlogPost> {
    const response = await api.post<BlogPostResponse>("/admin/blog", payload);
    return response.data.post;
  },

  async update(id: string, payload: BlogPostUpdatePayload): Promise<BlogPost> {
    const response = await api.put<BlogPostResponse>(`/admin/blog/${id}`, payload);
    return response.data.post;
  },

  async setStatus(id: string, payload: BlogPostStatusPayload): Promise<BlogPost> {
    const response = await api.patch<BlogPostResponse>(`/admin/blog/${id}/status`, payload);
    return response.data.post;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/admin/blog/${id}`);
  },
};
