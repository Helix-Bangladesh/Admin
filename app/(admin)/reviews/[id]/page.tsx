"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { AdminAlert } from "@/components/admin-ui";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { RatingStars } from "@/components/rating-stars";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useReview, useUpdateReviewStatus } from "@/hooks/use-reviews";
import { addAdminToast } from "@/lib/admin-toast";
import type { ReviewStatus } from "@/lib/types/review";

function formatDateTime(value?: string | null) {
    if (!value) return "—";
    return new Date(value).toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

export default function ReviewDetailPage() {
    const params = useParams<{ id: string }>();
    const reviewId = params?.id ?? "";
    const { data, isLoading, isError, error, refetch } = useReview(reviewId);
    const updateStatus = useUpdateReviewStatus();
    const [actionError, setActionError] = useState<string | null>(null);

    const review = data?.review;

    async function handleStatusChange(status: Extract<ReviewStatus, "approved" | "rejected">) {
        if (!review) return;
        setActionError(null);

        try {
            await updateStatus.mutateAsync({ id: review.id, status });
            addAdminToast(status === "approved" ? "Review approved" : "Review rejected");
        } catch (requestError) {
            setActionError(
                requestError instanceof Error ? requestError.message : "Unable to update the review status.",
            );
        }
    }

    if (isLoading) {
        return (
            <div className="space-y-6">
                <PageHeader title="Review" description="Loading review detail..." />
                <Card>
                    <CardContent className="space-y-3">
                        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                        <div className="h-4 w-64 animate-pulse rounded bg-muted" />
                        <div className="h-24 w-full animate-pulse rounded bg-muted" />
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (isError) {
        return (
            <div className="space-y-6">
                <PageHeader title="Review" />
                <AdminAlert title="Unable to load review">
                    {error.message || "The review API returned an error."}
                    <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
                        <RefreshCw className="h-4 w-4" />
                        Retry
                    </Button>
                </AdminAlert>
            </div>
        );
    }

    if (!review) {
        return (
            <div className="space-y-6">
                <PageHeader title="Review" />
                <EmptyState title="Review not found" description="This review may have been removed." />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <PageHeader
                title="Review detail"
                description={`Submitted ${formatDateTime(review.createdAt)}`}
                action={
                    <Button variant="outline" asChild>
                        <Link href="/reviews">
                            <ArrowLeft className="h-4 w-4" />
                            Back to Reviews
                        </Link>
                    </Button>
                }
            />

            {actionError ? <AdminAlert title="Unable to update review">{actionError}</AdminAlert> : null}

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Review</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        <div className="flex flex-wrap items-center gap-3">
                            <RatingStars rating={review.rating} size="md" />
                            <span className="text-sm font-semibold text-[#0b0b0c]">{review.rating}/5</span>
                            <StatusBadge label={review.status} />
                            {review.verifiedPurchase ? <Badge variant="outline">Verified purchase</Badge> : null}
                        </div>

                        <div>
                            <p className="text-sm font-medium text-[#0b0b0c]">Review text</p>
                            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#55555b]">
                                {review.comment}
                            </p>
                        </div>

                        {/* Review images are temporarily disabled — restore this block to re-enable review images. */}
                        {/*
                        <div>
                            <p className="text-sm font-medium text-[#0b0b0c]">
                                Review images ({review.images.length})
                            </p>
                            {review.images.length > 0 ? (
                                <div className="mt-3 grid grid-cols-3 gap-3">
                                    {review.images.map((image, index) => (
                                        <a
                                            key={`${image.url}-${index}`}
                                            href={image.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="relative block aspect-square overflow-hidden rounded-xl border border-border bg-[#f4f4f2]"
                                        >
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={image.url}
                                                alt={image.alt || `Review image ${index + 1}`}
                                                className="h-full w-full object-cover"
                                                loading="lazy"
                                            />
                                        </a>
                                    ))}
                                </div>
                            ) : (
                                <p className="mt-2 text-sm text-[#55555b]">No images attached.</p>
                            )}
                        </div>
                        */}
                    </CardContent>
                </Card>

                <div className="space-y-5">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Moderation</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <p className="text-sm text-[#55555b]">
                                Only approved reviews are shown on the product page and counted towards the rating.
                            </p>
                            <div className="flex flex-col gap-2">
                                <Button
                                    type="button"
                                    onClick={() => handleStatusChange("approved")}
                                    disabled={updateStatus.isPending || review.status === "approved"}
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    {updateStatus.isPending ? "Saving..." : "Approve review"}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => handleStatusChange("rejected")}
                                    disabled={updateStatus.isPending || review.status === "rejected"}
                                >
                                    <XCircle className="h-4 w-4" />
                                    Reject review
                                </Button>
                            </div>
                            <p className="text-xs text-[#55555b]">
                                Last moderated: {formatDateTime(review.moderatedAt)}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Customer</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <p className="font-medium text-[#0b0b0c]">
                                {review.customer?.username ?? "Unknown customer"}
                            </p>
                            <p className="text-[#55555b]">{review.customer?.email ?? "—"}</p>
                            <p className="text-xs text-[#55555b]">
                                Customer ID: {review.customer?.id ?? review.userId ?? "—"}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Product</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm">
                            {review.product ? (
                                <>
                                    <div className="flex items-center gap-3">
                                        {review.product.image ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={review.product.image}
                                                alt={review.product.title}
                                                className="h-12 w-12 rounded-xl border border-border object-cover"
                                                loading="lazy"
                                            />
                                        ) : null}
                                        <div className="min-w-0">
                                            <p className="truncate font-medium text-[#0b0b0c]">{review.product.title}</p>
                                            <p className="truncate text-xs text-[#55555b]">{review.product.slug}</p>
                                        </div>
                                    </div>
                                    <p className="text-xs text-[#55555b]">Product ID: {review.product.id}</p>
                                </>
                            ) : (
                                <p className="text-[#55555b]">Product no longer exists.</p>
                            )}
                            <p className="text-xs text-[#55555b]">
                                Linked order: {review.orderId ?? "—"}
                            </p>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
