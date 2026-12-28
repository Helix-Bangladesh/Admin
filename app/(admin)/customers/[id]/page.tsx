"use client";

import Link from "next/link";
import axios from "axios";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCustomer } from "@/hooks/use-customers";

function formatCurrency(amount: number) {
  return `BDT ${amount.toLocaleString("en-US")}`;
}

function formatDate(value?: string | null) {
  if (!value) {
    return "—";
  }

  return new Date(value).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = params?.id ?? "";
  const { data, isLoading, isError, error } = useCustomer(customerId);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="px-5 py-10 text-sm text-muted-foreground">
          Loading customer...
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;

    if (status === 404) {
      return (
        <EmptyState
          title="Customer not found"
          description="The requested customer could not be found in the admin customer list."
        />
      );
    }

    return (
      <EmptyState
        title="Unable to load customer"
        description={error.message || "The customers API returned an error."}
      />
    );
  }

  if (!data) {
    return (
      <EmptyState
        title="Customer not found"
        description="The requested customer could not be found in the admin customer list."
      />
    );
  }

  const { customer, summary, orders } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={customer.name}
        description={`Joined ${formatDate(customer.joinedAt)}`}
        action={
          <Button asChild variant="outline">
            <Link href="/customers">Back to Customers</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="text-sm text-muted-foreground">Total Orders</div>
            <div className="mt-2 break-words text-2xl font-semibold sm:text-3xl">{summary.totalOrders}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-sm text-muted-foreground">Total Spent</div>
            <div className="mt-2 break-words text-2xl font-semibold sm:text-3xl">{formatCurrency(summary.totalSpent)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-sm text-muted-foreground">Last Order</div>
            <div className="mt-2 break-words text-lg font-semibold">{formatDate(summary.lastOrderAt)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.6fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Customer Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Name</div>
              <div className="mt-2 font-medium">{customer.name}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Email</div>
              <div className="mt-2 font-medium">{customer.email}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Joined</div>
              <div className="mt-2 font-medium">{formatDate(customer.joinedAt)}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Role</div>
              <div className="mt-2">
                <Badge variant="outline">{customer.role}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Customer Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total Orders</span>
              <span className="font-medium">{summary.totalOrders}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Total Spent</span>
              <span className="font-medium">{formatCurrency(summary.totalSpent)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Last Order</span>
              <span className="font-medium">{formatDate(summary.lastOrderAt)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Order History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {orders.length > 0 ? (
            <div className="overflow-x-auto rounded-2xl border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order Number</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Payment Status</TableHead>
                    <TableHead>Order Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium text-foreground">
                        <Link href={`/orders/${order.id}`} className="hover:underline">
                          {order.orderNumber}
                        </Link>
                      </TableCell>
                      <TableCell>{formatDate(order.createdAt)}</TableCell>
                      <TableCell>{formatCurrency(order.totalAmount)}</TableCell>
                      <TableCell>
                        <StatusBadge label={order.paymentStatus} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge label={order.orderStatus} />
                      </TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/orders/${order.id}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              title="No orders yet"
              description="This customer has not placed any orders yet."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
