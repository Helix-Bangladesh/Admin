export type ActivityActorType = "admin" | "participant";

export type ActivityAction =
    | "CREATE"
    | "UPDATE"
    | "DELETE"
    | "PRICE_CHANGE"
    | "STOCK_CHANGE"
    | "STATUS_CHANGE"
    | "LOGIN"
    | "LOGOUT"
    | "REGISTER"
    | "CANCEL";

export type ActivityEntityType =
    | "PRODUCT"
    | "COMBO"
    | "ORDER"
    | "COUPON"
    | "CAMPAIGN"
    | "SETTINGS"
    | "INVENTORY"
    | "PARTICIPANT"
    | "ADMIN"
    | "ADDRESS"
    | "WISHLIST"
    | "REVIEW"
    | "BRAND"
    | "HERO_SLIDE"
    | "CATEGORY_BANNER"
    | "CATEGORY_IMAGE"
    | "DEALER_ENQUIRY"
    | "WARRANTY_REGISTRATION"
    | "PRE_ORDER"
    | "CUBEXO_PRODUCT"
    | "CUBEXO_SERIAL"
    | "CUBEXO_WARRANTY_REGISTRATION";

/** One immutable audit row. */
export type ActivityLogEntry = {
    id: string;
    actorId: string;
    actorType: ActivityActorType;
    actorName?: string;
    actorEmail?: string;
    action: ActivityAction;
    entityType: ActivityEntityType;
    entityId?: string;
    entityName?: string;
    description?: string;
    /** Only the fields that changed, or the snapshot for create/delete. */
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
    createdAt: string;
};

export type ActivityLogListResult = {
    items: ActivityLogEntry[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
};

export type ActivityLogQuery = {
    actorId?: string;
    action?: ActivityAction;
    entityType?: ActivityEntityType;
    from?: string;
    to?: string;
    search?: string;
    sort?: "newest" | "oldest";
    page?: number;
    limit?: number;
};

export type ActivityLogActor = {
    id: string;
    name?: string;
    email?: string;
};

export const ACTIVITY_ACTIONS: ActivityAction[] = [
    "CREATE",
    "UPDATE",
    "DELETE",
    "PRICE_CHANGE",
    "STOCK_CHANGE",
    "STATUS_CHANGE",
    "LOGIN",
    "LOGOUT",
    "REGISTER",
    "CANCEL",
];

export const ACTIVITY_ENTITY_TYPES: ActivityEntityType[] = [
    "PRODUCT",
    "COMBO",
    "ORDER",
    "COUPON",
    "CAMPAIGN",
    "SETTINGS",
    "INVENTORY",
    "PARTICIPANT",
    "ADMIN",
    "ADDRESS",
    "WISHLIST",
    "REVIEW",
    "BRAND",
    "HERO_SLIDE",
    "CATEGORY_BANNER",
    "CATEGORY_IMAGE",
    "DEALER_ENQUIRY",
    "WARRANTY_REGISTRATION",
    "PRE_ORDER",
    "CUBEXO_PRODUCT",
    "CUBEXO_SERIAL",
    "CUBEXO_WARRANTY_REGISTRATION",
];

export const ACTIVITY_ACTION_LABELS: Record<ActivityAction, string> = {
    CREATE: "CREATE",
    UPDATE: "UPDATE",
    DELETE: "DELETE",
    PRICE_CHANGE: "PRICE CHANGE",
    STOCK_CHANGE: "STOCK CHANGE",
    STATUS_CHANGE: "STATUS CHANGE",
    LOGIN: "LOGIN",
    LOGOUT: "LOGOUT",
    REGISTER: "REGISTER",
    CANCEL: "CANCEL",
};

const ENTITY_LABELS: Record<ActivityEntityType, string> = {
    PRODUCT: "Product",
    COMBO: "Combo",
    ORDER: "Order",
    COUPON: "Coupon",
    CAMPAIGN: "Campaign",
    SETTINGS: "Settings",
    INVENTORY: "Inventory",
    PARTICIPANT: "Participant",
    ADMIN: "Admin",
    ADDRESS: "Address",
    WISHLIST: "Wishlist",
    REVIEW: "Review",
    BRAND: "Brand",
    HERO_SLIDE: "Hero Slide",
    CATEGORY_BANNER: "Category Banner",
    CATEGORY_IMAGE: "Category Image",
    DEALER_ENQUIRY: "Dealer Enquiry",
    WARRANTY_REGISTRATION: "Warranty Registration",
    PRE_ORDER: "Pre-order",
    CUBEXO_PRODUCT: "CUBEXO Product",
    CUBEXO_SERIAL: "CUBEXO Serial Number",
    CUBEXO_WARRANTY_REGISTRATION: "CUBEXO Warranty Registration",
};

export const getActivityEntityLabel = (entityType: ActivityEntityType): string =>
    ENTITY_LABELS[entityType] ?? entityType;

/** Badge colours, kept inside the shared admin palette. */
export function getActivityActionClass(action: ActivityAction): string {
    switch (action) {
        case "CREATE":
        case "REGISTER":
        case "LOGIN":
            return "bg-success-soft text-success";
        case "DELETE":
        case "CANCEL":
            return "bg-accent-pale text-accent-dark";
        case "PRICE_CHANGE":
            return "bg-warning-soft text-warning";
        case "STOCK_CHANGE":
            return "bg-accent-pale text-accent-dark";
        case "STATUS_CHANGE":
            return "bg-purple-soft text-ink-soft";
        default:
            return "bg-info-soft text-info";
    }
}

export const getActivityActorLabel = (
    entry: Pick<ActivityLogEntry, "actorName" | "actorEmail">
): string => entry.actorName ?? entry.actorEmail ?? "Unknown";

/**
 * Fields that carry a currency value in before/after payloads, so the detail
 * view can render "৳1,200 → ৳1,300" instead of a bare number.
 */
const CURRENCY_FIELD_PATTERN = /price|amount|fee|discount|total|threshold|savings|cost/i;

export const formatActivityValue = (key: string, value: unknown): string => {
    if (value === null || value === undefined) {
        return "—";
    }

    if (typeof value === "boolean") {
        return value ? "Yes" : "No";
    }

    if (typeof value === "number") {
        return CURRENCY_FIELD_PATTERN.test(key)
            ? `৳${value.toLocaleString("en-IN")}`
            : value.toLocaleString("en-IN");
    }

    if (typeof value === "string") {
        if (/(at|date)$/i.test(key)) {
            const parsed = new Date(value);
            if (!Number.isNaN(parsed.getTime())) {
                return parsed.toLocaleString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                });
            }
        }

        return value;
    }

    return JSON.stringify(value, null, 2) ?? String(value);
};

/** True when the value needs the multi-line JSON treatment in the dialog. */
export const isStructuredActivityValue = (value: unknown): boolean =>
    typeof value === "object" && value !== null;

/** Field names that appear in either side of the change, in display order. */
export const getActivityChangeFields = (entry: Pick<ActivityLogEntry, "before" | "after">): string[] => {
    const fields = new Set<string>([
        ...Object.keys(entry.before ?? {}),
        ...Object.keys(entry.after ?? {}),
    ]);

    return Array.from(fields);
};

export const hasActivityChanges = (entry: Pick<ActivityLogEntry, "before" | "after">): boolean =>
    getActivityChangeFields(entry).length > 0;

export const formatActivityTimestamp = (value?: string): string => {
    if (!value) {
        return "-";
    }

    return new Date(value).toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};
