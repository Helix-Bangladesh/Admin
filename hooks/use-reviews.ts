"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { reviewService } from "@/services/review.service";
import type {
    AdminReviewListFilters,
    AdminReviewResponse,
    AdminReviewsResponse,
    ReviewStatus,
} from "@/lib/types/review";

export function useReviews(filters: AdminReviewListFilters) {
    return useQuery<AdminReviewsResponse, Error>({
        queryKey: [
            "admin-reviews",
            filters.search ?? "",
            filters.status,
            filters.rating,
            filters.verified,
            filters.page,
            filters.limit,
        ],
        queryFn: () => reviewService.getReviews(filters),
        placeholderData: keepPreviousData,
    });
}

export function useReview(id: string) {
    return useQuery<AdminReviewResponse, Error>({
        queryKey: ["admin-review", id],
        queryFn: () => reviewService.getReview(id),
        enabled: Boolean(id),
    });
}

export function useUpdateReviewStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: {
            id: string;
            status: Extract<ReviewStatus, "approved" | "rejected" | "pending">;
        }) => reviewService.updateStatus(payload.id, payload.status),
        onSuccess: async (result, variables) => {
            await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
            await queryClient.invalidateQueries({ queryKey: ["admin-review", variables.id] });
            // Approved/rejected reviews change the public product rating aggregation.
            await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
            if (result?.review?.productId) {
                await queryClient.invalidateQueries({
                    queryKey: ["admin-product", result.review.productId],
                });
            }
        },
    });
}
