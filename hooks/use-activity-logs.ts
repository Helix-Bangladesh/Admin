import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { activityLogService } from "@/services/activity-log.service";
import type {
    ActivityActorType,
    ActivityLogActor,
    ActivityLogEntry,
    ActivityLogListResult,
    ActivityLogQuery,
} from "@/lib/types/activity-log";

export const ACTIVITY_LOGS_QUERY_KEY = ["admin-activity-logs"] as const;
export const ACTIVITY_LOG_ACTORS_QUERY_KEY = ["admin-activity-log-actors"] as const;

/** Server-side filtered/paginated audit feed — never loads the whole collection. */
export function useActivityLogs(audience: ActivityActorType, query: ActivityLogQuery = {}) {
    return useQuery<ActivityLogListResult, Error>({
        queryKey: [...ACTIVITY_LOGS_QUERY_KEY, audience, query],
        queryFn: () => activityLogService.list(audience, query),
        placeholderData: keepPreviousData,
    });
}

/**
 * Detail view. The row data is used as initial data so the dialog renders
 * instantly, then the detail endpoint refreshes it.
 */
export function useActivityLogDetail(
    audience: ActivityActorType,
    entry: ActivityLogEntry | null,
    options: { enabled?: boolean } = {},
) {
    return useQuery<ActivityLogEntry, Error>({
        queryKey: [...ACTIVITY_LOGS_QUERY_KEY, audience, "detail", entry?.id ?? "none"],
        queryFn: () => activityLogService.getById(audience, entry!.id),
        initialData: entry ?? undefined,
        enabled: (options.enabled ?? true) && Boolean(entry),
    });
}

export function useActivityLogActors(audience: ActivityActorType) {
    return useQuery<ActivityLogActor[], Error>({
        queryKey: [...ACTIVITY_LOG_ACTORS_QUERY_KEY, audience],
        queryFn: () => activityLogService.listActors(audience),
    });
}
