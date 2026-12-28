"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { AdminMobileList, AdminMobileRow } from "@/components/admin-ui";
import { PageHeader } from "@/components/page-header";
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
import { useCustomers } from "@/hooks/use-customers";
import type { CustomerListItem } from "@/lib/types/customer";

const PAGE_SIZE = 10;

function formatCurrency(amount: number) {
  return `BDT ${amount.toLocaleString("en-US")}`;
}

function formatDate(value?: string | null) {
  if (!value) {
    return "—";
  }

  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function CustomersTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 6 }).map((_, index) => (
        <TableRow key={index}>
          <TableCell>
            <div className="h-4 w-40 animate-pulse rounded bg-muted" />
          </TableCell>
          <TableCell>
            <div className="h-4 w-44 animate-pulse rounded bg-muted" />
          </TableCell>
          <TableCell>
            <div className="h-4 w-28 animate-pulse rounded bg-muted" />
          </TableCell>
          <TableCell>
            <div className="h-4 w-20 animate-pulse rounded bg-muted" />
          </TableCell>
          <TableCell>
            <div className="h-4 w-28 animate-pulse rounded bg-muted" />
          </TableCell>
          <TableCell>
            <div className="h-4 w-28 animate-pulse rounded bg-muted" />
          </TableCell>
          <TableCell>
            <div className="h-8 w-20 animate-pulse rounded-md bg-muted" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
}

export default function CustomersPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      page,
      limit: PAGE_SIZE,
    }),
    [debouncedSearch, page],
  );

  const { data, isLoading, isFetching, isError, error, refetch } = useCustomers(filters);

  const customers = data?.customers ?? [];
  const totalPages = Math.max(data?.totalPages ?? 0, 1);
  const hasCustomers = customers.length > 0;
  const isFiltered = Boolean(debouncedSearch);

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
        title="Customers"
        description="Registered customer accounts with real order activity from the existing backend."
      />

      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="text-base">Filters</CardTitle>
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="space-y-2 lg:col-span-2">
              <label className="text-sm font-medium">Search</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search customer name or email"
                  className="pl-9"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isError ? (
            <div className="rounded-2xl border border-[#eadfc8] bg-[#f7f7f5] px-4 py-4 text-sm text-[#b76e00]">
              <div className="font-medium">Unable to load customers</div>
              <p className="mt-1">{error.message || "The customers API returned an error."}</p>
              <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : isLoading ? (
            <>
              <div className="hidden overflow-x-auto rounded-2xl border border-border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead>Total Orders</TableHead>
                      <TableHead>Total Spent</TableHead>
                      <TableHead>Last Order</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <CustomersTableSkeleton />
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
          ) : hasCustomers ? (
            <>
              {isFetching ? (
                <div className="text-xs text-muted-foreground">Updating results...</div>
              ) : null}
              <div className="hidden overflow-x-auto rounded-2xl border border-border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead>Total Orders</TableHead>
                      <TableHead>Total Spent</TableHead>
                      <TableHead>Last Order</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customers.map((customer: CustomerListItem) => (
                      <TableRow key={customer.id}>
                        <TableCell className="font-medium text-foreground">{customer.name}</TableCell>
                        <TableCell>{customer.email}</TableCell>
                        <TableCell>{formatDate(customer.joinedAt)}</TableCell>
                        <TableCell>{customer.totalOrders}</TableCell>
                        <TableCell>{formatCurrency(customer.totalSpent)}</TableCell>
                        <TableCell>{formatDate(customer.lastOrderAt)}</TableCell>
                        <TableCell>
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/customers/${customer.id}`}>View</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <AdminMobileList>
                {customers.map((customer: CustomerListItem) => (
                  <AdminMobileRow key={customer.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[#0b0b0c]">{customer.name}</div>
                        <div className="mt-1 truncate text-xs text-[#55555b]">{customer.email}</div>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-[#55555b]">
                        {customer.totalOrders} order{customer.totalOrders === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#55555b]">
                      <span>Joined {formatDate(customer.joinedAt)}</span>
                      <span>Spent {formatCurrency(customer.totalSpent)}</span>
                      <span>Last order {formatDate(customer.lastOrderAt)}</span>
                    </div>
                    <Button variant="outline" size="sm" asChild className="w-full">
                      <Link href={`/customers/${customer.id}`}>View customer</Link>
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
              title={isFiltered ? "No matching customers" : "No customers found"}
              description={
                isFiltered
                  ? "Try a different name or email search."
                  : "The customers API returned an empty list."
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
