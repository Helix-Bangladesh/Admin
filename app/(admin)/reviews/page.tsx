"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { AdminAlert, AdminField, AdminFilterBar, AdminMobileList, AdminMobileRow, AdminSelect } from "@/components/admin-ui";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { RatingStars } from "@/components/rating-stars";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useReviews } from "@/hooks/use-reviews";
import type { AdminReview, ReviewStatus } from "@/lib/types/review";

const PAGE_SIZE = 10;

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function ReviewsTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 6 }).map((_, index) => (
        <TableRow key={index}>
          {Array.from({ length: 7 }).map((__, cell) => (
            <TableCell key={cell}>
              <div className="h-4 w-24 animate-pulse rounded bg-muted" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  );
}

export default function ReviewsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<ReviewStatus | "all">("all");
  const [rating, setRating] = useState<string>("all");
  const [verified, setVerified] = useState<"all" | "true" | "false">("all");
  const [page, setPage] = useState(1);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      status,
      rating: rating === "all" ? ("all" as const) : Number(rating),
      verified,
      page,
      limit: PAGE_SIZE,
    }),
    [debouncedSearch, page, rating, status, verified],
  );

  const { data, isLoading, isFetching, isError, error, refetch } = useReviews(filters);

  const reviews = data?.reviews ?? [];
  const totalPages = Math.max(data?.pagination.totalPages ?? 0, 1);
  const hasReviews = reviews.length > 0;
  const hasFilters = Boolean(
    debouncedSearch || status !== "all" || rating !== "all" || verified !== "all",
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews"
        description="Moderate customer reviews before they appear on the storefront."
      />

      {typeof data?.pendingCount === "number" && data.pendingCount > 0 ? (
        <AdminAlert
          title={`${data.pendingCount} review${data.pendingCount === 1 ? "" : "s"} awaiting moderation`}
          tone="warning"
        >
          Pending reviews stay hidden from the storefront until approved.
        </AdminAlert>
      ) : null}

      <AdminFilterBar className="xl:[&>div]:grid-cols-4">
        <AdminField label="Search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search customer, product, or review text"
              className="pl-9"
            />
          </div>
        </AdminField>
        <AdminField label="Status">
          <AdminSelect
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as ReviewStatus | "all");
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </AdminSelect>
        </AdminField>
        <AdminField label="Rating">
          <AdminSelect
            value={rating}
            onChange={(event) => {
              setRating(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All ratings</option>
            <option value="5">5 stars</option>
            <option value="4">4 stars</option>
            <option value="3">3 stars</option>
            <option value="2">2 stars</option>
            <option value="1">1 star</option>
          </AdminSelect>
        </AdminField>
        <AdminField label="Verified purchase">
          <AdminSelect
            value={verified}
            onChange={(event) => {
              setVerified(event.target.value as "all" | "true" | "false");
              setPage(1);
            }}
          >
            <option value="all">All reviews</option>
            <option value="true">Verified only</option>
            <option value="false">Unverified only</option>
          </AdminSelect>
        </AdminField>
      </AdminFilterBar>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Customer reviews</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isError ? (
            <AdminAlert title="Unable to load reviews">
              {error.message || "The reviews API returned an error."}
              <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </AdminAlert>
          ) : isLoading ? (
            <>
              <div className="hidden overflow-x-auto rounded-2xl border border-border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Rating</TableHead>
                      <TableHead>Verified</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <ReviewsTableSkeleton />
                </Table>
              </div>
              <div className="space-y-2.5 md:hidden" aria-hidden="true">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="rounded-2xl border border-border bg-white p-4">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                    <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-muted" />
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="h-3 w-24 animate-pulse rounded bg-muted" />
                      <div className="h-8 w-24 animate-pulse rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : hasReviews ? (
            <>
              {isFetching ? (
                <div className="text-xs text-muted-foreground">Updating results...</div>
              ) : null}
              <div className="hidden overflow-x-auto rounded-2xl border border-border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Rating</TableHead>
                      <TableHead>Verified</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reviews.map((review: AdminReview) => (
                      <TableRow key={review.id}>
                        <TableCell className="font-medium text-foreground">
                          {review.customer?.username ?? "Unknown customer"}
                        </TableCell>
                        <TableCell>{review.product?.title ?? "Deleted product"}</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-2">
                            <RatingStars rating={review.rating} />
                            <span className="text-xs text-muted-foreground">{review.rating}/5</span>
                          </span>
                        </TableCell>
                        <TableCell>
                          {review.verifiedPurchase ? (
                            <Badge variant="outline">Verified</Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge label={review.status} />
                        </TableCell>
                        <TableCell>{formatDate(review.createdAt)}</TableCell>
                        <TableCell>
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/reviews/${review.id}`}>View</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <AdminMobileList>
                {reviews.map((review: AdminReview) => (
                  <AdminMobileRow key={review.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[#0b0b0c]">
                          {review.customer?.username ?? "Unknown customer"}
                        </div>
                        <div className="mt-1 truncate text-xs text-[#55555b]">
                          {review.product?.title ?? "Deleted product"}
                        </div>
                      </div>
                      <StatusBadge label={review.status} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#55555b]">
                      <span className="flex items-center gap-2">
                        <RatingStars rating={review.rating} />
                        <span>{review.rating}/5</span>
                      </span>
                      <span>Submitted {formatDate(review.createdAt)}</span>
                      {review.verifiedPurchase ? <Badge variant="outline">Verified</Badge> : null}
                    </div>
                    <Button variant="outline" size="sm" asChild className="w-full">
                      <Link href={`/reviews/${review.id}`}>View review</Link>
                    </Button>
                  </AdminMobileRow>
                ))}
              </AdminMobileList>

              <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPage((current) => Math.max(current - 1, 1))}
                    disabled={page <= 1}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
                    disabled={page >= totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              title={hasFilters ? "No matching reviews" : "No reviews yet"}
              description={
                hasFilters
                  ? "Try a different search term or clear the filters."
                  : "Customer reviews will appear here once they are submitted."
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

