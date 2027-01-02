"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, ScrollText, Search } from "lucide-react";
import {
    AdminAlert,
    AdminField,
    AdminFilterBar,
    AdminMobileList,
    AdminPage,
    AdminPagination,
    AdminSelect,
    AdminTableShell,
} from "@/components/admin-ui";
import { ActivityLogDetailDialog } from "@/components/activity-log-detail-dialog";
import { ActivityLogMobileList, ActivityLogTable } from "@/components/activity-log-table";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useActivityLogActors, useActivityLogDetail, useActivityLogs } from "@/hooks/use-activity-logs";
import {
    ACTIVITY_ACTION_LABELS,
    ACTIVITY_ACTIONS,
    ACTIVITY_ENTITY_TYPES,
    getActivityEntityLabel,
    type ActivityAction,
    type ActivityActorType,
    type ActivityEntityType,
    type ActivityLogEntry,
} from "@/lib/types/activity-log";

const PAGE_SIZE = 25;

/**
 * Both audit feeds share this page — only the audience (and therefore the
 * backend endpoint) differs.
 */
export function ActivityLogPage({ audience }: { audience: ActivityActorType }) {
    const isAdminFeed = audience === "admin";
    const actorLabel = isAdminFeed ? "Admin" : "Participant";

    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [action, setAction] = useState<ActivityAction | "all">("all");
    const [entityType, setEntityType] = useState<ActivityEntityType | "all">("all");
    const [actorId, setActorId] = useState("all");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [sort, setSort] = useState<"newest" | "oldest">("newest");
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<ActivityLogEntry | null>(null);

    // Deep links from CUBEXO warranty records pre-fill the audit search.
    useEffect(() => {
        const timer = window.setTimeout(() => {
            const params = new URLSearchParams(window.location.search);
            const searchParam = params.get("search");
            const entityTypeParam = params.get("entityType");

            if (searchParam) setSearchInput(searchParam);
            if (entityTypeParam && ACTIVITY_ENTITY_TYPES.includes(entityTypeParam as ActivityEntityType)) {
                setEntityType(entityTypeParam as ActivityEntityType);
            }
        }, 0);

        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
            setPage(1);
        }, 300);

        return () => window.clearTimeout(timer);
    }, [searchInput]);

    const query = useMemo(
        () => ({
            action: action === "all" ? undefined : action,
            entityType: entityType === "all" ? undefined : entityType,
            actorId: actorId === "all" ? undefined : actorId,
            search: debouncedSearch === "" ? undefined : debouncedSearch,
            from: from === "" ? undefined : new Date(`${from}T00:00:00`).toISOString(),
            to: to === "" ? undefined : new Date(`${to}T23:59:59.999`).toISOString(),
            sort,
            page,
            limit: PAGE_SIZE,
        }),
        [action, actorId, debouncedSearch, entityType, from, page, sort, to],
    );

    const { data, isLoading, isFetching, isError, error, refetch } = useActivityLogs(audience, query);
    const { data: actors } = useActivityLogActors(audience);
    const detail = useActivityLogDetail(audience, selected);

    const entries = data?.items ?? [];
    const totalPages = data?.totalPages ?? 1;
    const hasFilters =
        debouncedSearch !== "" ||
        action !== "all" ||
        entityType !== "all" ||
        actorId !== "all" ||
        from !== "" ||
        to !== "" ||
        sort !== "newest";

    const resetFilters = () => {
        setSearchInput("");
        setDebouncedSearch("");
        setAction("all");
        setEntityType("all");
        setActorId("all");
        setFrom("");
        setTo("");
        setSort("newest");
        setPage(1);
    };

    const handleSelect = (entry: ActivityLogEntry) => setSelected(entry);

    return (
        <AdminPage>
            <PageHeader
                title={isAdminFeed ? "Admin Activity" : "Participant Activity"}
                description={
                    isAdminFeed
                        ? "Audit trail of admin actions — who changed what, when, and the before/after values."
                        : "Audit trail of participant actions such as registrations, logins, addresses, wishlist and orders."
                }
                action={
                    <Button variant="outline" type="button" onClick={() => refetch()}>
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </Button>
                }
            />

            <AdminFilterBar className="xl:[&>div]:grid-cols-4">
                <AdminField label="Search">
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                        <Input
                            value={searchInput}
                            onChange={(event) => setSearchInput(event.target.value)}
                            placeholder="Search description, entity, or actor"
                            className="pl-9"
                        />
                    </div>
                </AdminField>
                <AdminField label="Action">
                    <AdminSelect
                        value={action}
                        onChange={(event) => {
                            setAction(event.target.value as ActivityAction | "all");
                            setPage(1);
                        }}
                    >
                        <option value="all">All actions</option>
                        {ACTIVITY_ACTIONS.map((entry) => (
                            <option key={entry} value={entry}>
                                {ACTIVITY_ACTION_LABELS[entry]}
                            </option>
                        ))}
                    </AdminSelect>
                </AdminField>
                <AdminField label="Entity type">
                    <AdminSelect
                        value={entityType}
                        onChange={(event) => {
                            setEntityType(event.target.value as ActivityEntityType | "all");
                            setPage(1);
                        }}
                    >
                        <option value="all">All entities</option>
                        {ACTIVITY_ENTITY_TYPES.map((entry) => (
                            <option key={entry} value={entry}>
                                {getActivityEntityLabel(entry)}
                            </option>
                        ))}
                    </AdminSelect>
                </AdminField>
                <AdminField label={actorLabel}>
                    <AdminSelect
                        value={actorId}
                        onChange={(event) => {
                            setActorId(event.target.value);
                            setPage(1);
                        }}
                    >
                        <option value="all">All {isAdminFeed ? "admins" : "participants"}</option>
                        {(actors ?? []).map((actor) => (
                            <option key={actor.id} value={actor.id}>
                                {actor.name ?? actor.email ?? actor.id}
                            </option>
                        ))}
                    </AdminSelect>
                </AdminField>
                <AdminField label="From">
                    <Input
                        type="date"
                        value={from}
                        onChange={(event) => {
                            setFrom(event.target.value);
                            setPage(1);
                        }}
                    />
                </AdminField>
                <AdminField label="To">
                    <Input
                        type="date"
                        value={to}
                        onChange={(event) => {
                            setTo(event.target.value);
                            setPage(1);
                        }}
                    />
                </AdminField>
                <AdminField label="Order">
                    <AdminSelect
                        value={sort}
                        onChange={(event) => {
                            setSort(event.target.value as "newest" | "oldest");
                            setPage(1);
                        }}
                    >
                        <option value="newest">Newest first</option>
                        <option value="oldest">Oldest first</option>
                    </AdminSelect>
                </AdminField>
            </AdminFilterBar>

            <Card>
                <CardContent className="space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2 text-sm text-ink-soft">
                            <ScrollText className="h-4 w-4" />
                            {isLoading ? "Loading activity..." : `${data?.total ?? 0} recorded actions`}
                            {isFetching && !isLoading ? " · refreshing" : ""}
                        </div>
                        {hasFilters ? (
                            <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                                Clear filters
                            </Button>
                        ) : null}
                    </div>

                    {isError ? (
                        <AdminAlert title="Unable to load activity logs" tone="danger">
                            {error?.message || "The activity log API returned an error."}
                            <Button variant="outline" type="button" className="mt-4" onClick={() => refetch()}>
                                <RefreshCw className="h-4 w-4" />
                                Retry
                            </Button>
                        </AdminAlert>
                    ) : isLoading ? (
                        <div className="space-y-3">
                            {Array.from({ length: 6 }).map((_, index) => (
                                <div key={index} className="h-14 admin-skeleton rounded-xl" />
                            ))}
                        </div>
                    ) : entries.length === 0 ? (
                        <EmptyState
                            title="No activity recorded yet"
                            description={
                                hasFilters
                                    ? "No audit entries match these filters. Try widening the date range or clearing them."
                                    : "Actions performed in the admin panel and by participants will appear here."
                            }
                        />
                    ) : (
                        <>
                            <AdminTableShell className="hidden md:block">
                                <ActivityLogTable entries={entries} onSelect={handleSelect} actorLabel={actorLabel} />
                            </AdminTableShell>

                            <AdminMobileList>
                                <ActivityLogMobileList entries={entries} onSelect={handleSelect} actorLabel={actorLabel} />
                            </AdminMobileList>
                        </>
                    )}

                    <AdminPagination
                        page={data?.page ?? page}
                        totalPages={totalPages}
                        onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
                        onNext={() => setPage((current) => Math.min(current + 1, totalPages))}
                    />
                </CardContent>
            </Card>

            {selected && detail.data ? (
                <ActivityLogDetailDialog
                    key={selected.id}
                    entry={detail.data}
                    onClose={() => setSelected(null)}
                />
            ) : null}

            <p className="text-xs text-ink-soft">
                Logs are read-only audit records. Each feed only ever contains its own actor type, and the recorded actor
                always comes from the authenticated session — never from the request body.
            </p>
        </AdminPage>
    );
}
