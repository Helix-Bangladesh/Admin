"use client";

import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    formatActivityTimestamp,
    formatActivityValue,
    getActivityActionClass,
    getActivityActorLabel,
    getActivityChangeFields,
    getActivityEntityLabel,
    isStructuredActivityValue,
    ACTIVITY_ACTION_LABELS,
    type ActivityLogEntry,
} from "@/lib/types/activity-log";
import { cn } from "@/lib/utils";

/** camelCase / snake_case field names → "Sale price". */
function humanizeField(field: string) {
    const spaced = field
        .replace(/[_-]+/g, " ")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .trim();

    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function ValueCell({ field, value }: { field: string; value: unknown }) {
    if (value === null || value === undefined) {
        return <span className="text-sm text-ink-faint">—</span>;
    }

    if (isStructuredActivityValue(value)) {
        return (
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-[12px] bg-surface-soft px-2.5 py-1.5 text-[11px] leading-5 text-ink-soft">
                {formatActivityValue(field, value)}
            </pre>
        );
    }

    return (
        <span className={cn("break-words text-sm", typeof value === "number" ? "font-medium text-ink" : "text-ink-soft")}>
            {formatActivityValue(field, value)}
        </span>
    );
}

function MetaItem({ label, value }: { label: string; value?: string }) {
    return (
        <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">{label}</p>
            <p className="mt-1 truncate text-sm text-ink" title={value ?? undefined}>
                {value || "—"}
            </p>
        </div>
    );
}

/** Read-only audit detail — no edit or delete affordances by design. */
export function ActivityLogDetailDialog({
    entry,
    onClose,
}: {
    entry: ActivityLogEntry;
    onClose: () => void;
}) {
    const fields = getActivityChangeFields(entry);
    const metadata = entry.metadata ? Object.entries(entry.metadata) : [];

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto admin-modal-backdrop px-4 py-6 sm:items-center">
            <div className="w-full max-h-[calc(100dvh-3rem)] max-w-3xl overflow-y-auto admin-glass-strong admin-modal-panel rounded-[28px] p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                className={cn(
                                    "px-2.5 py-1 text-[11px] font-semibold",
                                    getActivityActionClass(entry.action),
                                )}
                            >
                                {ACTIVITY_ACTION_LABELS[entry.action]}
                            </Badge>
                            <Badge variant="outline">{getActivityEntityLabel(entry.entityType)}</Badge>
                            <span className="text-xs text-ink-soft">{formatActivityTimestamp(entry.createdAt)}</span>
                        </div>
                        <h3 className="text-base font-semibold text-ink">
                            {entry.description ?? `${ACTIVITY_ACTION_LABELS[entry.action]} ${getActivityEntityLabel(entry.entityType)}`}
                        </h3>
                    </div>
                    <Button type="button" variant="outline" onClick={onClose}>
                        Close
                    </Button>
                </div>

                <div className="mt-5 grid gap-4 rounded-[18px] border border-line bg-surface-soft px-4 py-4 sm:grid-cols-2">
                    <MetaItem
                        label={entry.actorType === "admin" ? "Admin" : "Participant"}
                        value={getActivityActorLabel(entry)}
                    />
                    <MetaItem label="Actor email" value={entry.actorEmail} />
                    <MetaItem
                        label="Entity"
                        value={`${getActivityEntityLabel(entry.entityType)}${entry.entityName ? ` — ${entry.entityName}` : ""}`}
                    />
                    <MetaItem label="Entity ID" value={entry.entityId} />
                    <MetaItem label="IP address" value={entry.ipAddress} />
                    <MetaItem label="User agent" value={entry.userAgent} />
                </div>

                <div className="mt-5">
                    <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-ink">Changes</p>
                        {fields.length > 0 ? (
                            <span className="text-xs text-ink-soft">
                                {fields.length} field{fields.length === 1 ? "" : "s"}
                            </span>
                        ) : null}
                    </div>

                    {fields.length === 0 ? (
                        <p className="mt-2 rounded-[18px] border border-dashed border-line bg-surface-soft px-4 py-4 text-sm text-ink-soft">
                            No field-level before/after values were recorded for this action.
                        </p>
                    ) : (
                        <div className="mt-3 space-y-2">
                            {fields.map((field) => {
                                const before = entry.before?.[field];
                                const after = entry.after?.[field];
                                const unchanged = JSON.stringify(before ?? null) === JSON.stringify(after ?? null);

                                return (
                                    <div key={field} className="rounded-xl border border-line px-3 py-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                                                {humanizeField(field)}
                                            </p>
                                            {!unchanged ? <ArrowRight className="h-3.5 w-3.5 text-primary" /> : null}
                                        </div>
                                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                            <div className="rounded-lg bg-surface-warm px-3 py-2">
                                                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                                                    Before
                                                </p>
                                                <div className="mt-1">
                                                    <ValueCell field={field} value={before} />
                                                </div>
                                            </div>
                                            <div className="rounded-lg bg-success-soft px-3 py-2">
                                                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                                                    After
                                                </p>
                                                <div className="mt-1">
                                                    <ValueCell field={field} value={after} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {metadata.length > 0 ? (
                    <div className="mt-5">
                        <p className="text-sm font-semibold text-ink">Metadata</p>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {metadata.map(([key, value]) => (
                                <div key={key} className="rounded-lg border border-line px-3 py-2">
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                                        {humanizeField(key)}
                                    </p>
                                    <div className="mt-1">
                                        <ValueCell field={key} value={value} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                <p className="mt-4 text-xs text-ink-soft">
                    Audit records are immutable — corrections appear as new activity entries instead.
                </p>
            </div>
        </div>
    );
}
