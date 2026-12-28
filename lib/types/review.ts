export type ReviewStatus = "pending" | "approved" | "rejected";

export type ReviewImage = {
    provider: "imagekit";
    fileId?: string | null;
    url: string;
    name?: string;
    width?: number;
    height?: number;
    size?: number;
    mimeType?: string;
    alt?: string;
    sortOrder?: number;
};

export type ReviewProductRef = {
    id: string;
    title: string;
    slug: string;
    image: string;
} | null;

export type ReviewCustomerRef = {
    id: string;
    username: string;
    email: string;
} | null;

export type AdminReview = {
    id: string;
    productId: string | null;
    userId: string | null;
    orderId: string | null;
    rating: number;
    comment: string;
    images: ReviewImage[];
    status: ReviewStatus;
    verifiedPurchase: boolean;
    createdAt: string;
    updatedAt?: string;
    moderatedAt?: string | null;
    product: ReviewProductRef;
    customer: ReviewCustomerRef;
};

export type AdminReviewListFilters = {
    search?: string;
    status: ReviewStatus | "all";
    rating: number | "all";
    verified: "all" | "true" | "false";
    page: number;
    limit: number;
};

export type AdminReviewsResponse = {
    success: boolean;
    reviews: AdminReview[];
    pendingCount: number;
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
};

export type AdminReviewResponse = {
    success: boolean;
    review: AdminReview;
};
