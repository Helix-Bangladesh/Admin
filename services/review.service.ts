import { api } from "@/lib/api";
import type {
    AdminReviewListFilters,
    AdminReviewResponse,
    AdminReviewsResponse,
    ReviewStatus,
} from "@/lib/types/review";

function buildParams(filters: AdminReviewListFilters) {
    const params: Record<string, string> = {
        page: String(filters.page),
        limit: String(filters.limit),
    };

    if (filters.search) params.search = filters.search;
    if (filters.status && filters.status !== "all") params.status = filters.status;
    if (filters.rating && filters.rating !== "all") params.rating = String(filters.rating);
    if (filters.verified && filters.verified !== "all") params.verified = filters.verified;

    return params;
}

export const reviewService = {
    async getReviews(filters: AdminReviewListFilters): Promise<AdminReviewsResponse> {
        const response = await api.get<AdminReviewsResponse>("/admin/reviews", {
            params: buildParams(filters),
        });
        return response.data;
    },

    async getReview(id: string): Promise<AdminReviewResponse> {
        const response = await api.get<AdminReviewResponse>(`/admin/reviews/${id}`);
        return response.data;
    },

    async updateStatus(id: string, status: Extract<ReviewStatus, "approved" | "rejected" | "pending">) {
        const response = await api.patch<AdminReviewResponse>(`/admin/reviews/${id}/status`, { status });
        return response.data;
    },
};
