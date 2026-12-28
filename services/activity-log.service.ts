import { api } from "@/lib/api";
import type {
    ActivityActorType,
    ActivityLogActor,
    ActivityLogEntry,
    ActivityLogListResult,
    ActivityLogQuery,
} from "@/lib/types/activity-log";

const BASE = "/activity-logs";

const buildParams = (query: ActivityLogQuery): Record<string, string | number> => {
    const params: Record<string, string | number> = {};

    if (query.actorId) params.actorId = query.actorId;
    if (query.action) params.action = query.action;
    if (query.entityType) params.entityType = query.entityType;
    if (query.from) params.from = query.from;
    if (query.to) params.to = query.to;
    if (query.search) params.search = query.search;
    if (query.sort) params.sort = query.sort;
    if (query.page) params.page = query.page;
    if (query.limit) params.limit = query.limit;

    return params;
};

const normalizeList = (
    data: { items?: ActivityLogEntry[]; total?: number; page?: number; limit?: number; totalPages?: number }
): ActivityLogListResult => ({
    items: data.items ?? [],
    total: data.total ?? 0,
    page: data.page ?? 1,
    limit: data.limit ?? 25,
    totalPages: Math.max(data.totalPages ?? 1, 1),
});

/** `admin` and `participant` feeds are separate, admin-only endpoints. */
export const activityLogService = {
    async list(audience: ActivityActorType, query: ActivityLogQuery = {}): Promise<ActivityLogListResult> {
        const path = audience === "admin" ? `${BASE}/admin` : `${BASE}/participants`;
        const response = await api.get<{ success: boolean } & ActivityLogListResult>(path, {
            params: buildParams(query),
        });

        return normalizeList(response.data);
    },

    async getById(audience: ActivityActorType, activityId: string): Promise<ActivityLogEntry> {
        const path = audience === "admin" ? `${BASE}/admin/${activityId}` : `${BASE}/participants/${activityId}`;
        const response = await api.get<{ success: boolean; activity: ActivityLogEntry }>(path);

        return response.data.activity;
    },

    /** Distinct actors seen in a feed, for the "filter by admin" select. */
    async listActors(audience: ActivityActorType): Promise<ActivityLogActor[]> {
        const response = await api.get<{ success: boolean; actors: ActivityLogActor[] }>(
            `${BASE}/actors`,
            { params: { actorType: audience } },
        );

        return response.data.actors ?? [];
    },
};
