"use client";

import { Diff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    ACTIVITY_ACTION_LABELS,
    formatActivityTimestamp,
    getActivityActionClass,
    getActivityActorLabel,
    getActivityChangeFields,
    getActivityEntityLabel,
    type ActivityLogEntry,
} from "@/lib/types/activity-log";
import { cn } from "@/lib/utils";

function ChangeIndicator({ entry }: { entry: ActivityLogEntry }) {
    const fields = getActivityChangeFields(entry);

    if (fields.length === 0) {
        return <span className="text-xs text-[#97979d]">—</span>;
    }

    return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f4f2] px-2.5 py-1 text-[11px] font-semibold text-[#b90f15]">
            <Diff className="h-3.5 w-3.5" />
            {fields.length} field{fields.length === 1 ? "" : "s"}
        </span>
    );
}

function ActionBadge({ entry }: { entry: ActivityLogEntry }) {
    return (
        <Badge className={cn("px-2.5 py-1 text-[11px] font-semibold", getActivityActionClass(entry.action))}>
            {ACTIVITY_ACTION_LABELS[entry.action]}
        </Badge>
    );
}

function EntityCell({ entry }: { entry: ActivityLogEntry }) {
    return (
        <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{getActivityEntityLabel(entry.entityType)}</Badge>
            </div>
            {entry.entityName ? (
                <p className="mt-1 truncate text-xs text-[#55555b]" title={entry.entityName}>
                    {entry.entityName}
                </p>
            ) : null}
        </div>
    );
}

export function ActivityLogTable({
    entries,
    onSelect,
    actorLabel,
}: {
    entries: ActivityLogEntry[];
    onSelect: (entry: ActivityLogEntry) => void;
    actorLabel: string;
}) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{actorLabel}</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Entity</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Before / After</TableHead>
                    <TableHead>Date &amp; Time</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {entries.map((entry) => (
                    <TableRow
                        key={entry.id}
                        className="cursor-pointer transition-colors hover:bg-[#ffffff]"
                        onClick={() => onSelect(entry)}
                    >
                        <TableCell>
                            <div className="min-w-[150px]">
                                <p className="truncate text-sm font-semibold text-[#0b0b0c]">{getActivityActorLabel(entry)}</p>
                                {entry.actorEmail ? (
                                    <p className="truncate text-xs text-[#55555b]">{entry.actorEmail}</p>
                                ) : null}
                            </div>
                        </TableCell>
                        <TableCell>
                            <ActionBadge entry={entry} />
                        </TableCell>
                        <TableCell>
                            <EntityCell entry={entry} />
                        </TableCell>
                        <TableCell>
                            <p className="max-w-[320px] text-sm leading-6 text-[#55555b]">
                                {entry.description ?? "—"}
                            </p>
                        </TableCell>
                        <TableCell>
                            <ChangeIndicator entry={entry} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-[#55555b]">
                            {formatActivityTimestamp(entry.createdAt)}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

export function ActivityLogMobileList({
    entries,
    onSelect,
    actorLabel,
}: {
    entries: ActivityLogEntry[];
    onSelect: (entry: ActivityLogEntry) => void;
    actorLabel: string;
}) {
    return (
        <div className="divide-y divide-[#e8e8e5]">
            {entries.map((entry) => (
                <button
                    key={entry.id}
                    type="button"
                    onClick={() => onSelect(entry)}
                    className="flex w-full flex-col gap-2 px-1 py-4 text-left transition-colors hover:bg-[#ffffff]"
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <ActionBadge entry={entry} />
                        <Badge variant="outline">{getActivityEntityLabel(entry.entityType)}</Badge>
                    </div>
                    <p className="text-sm leading-6 text-[#0b0b0c]">{entry.description ?? "—"}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#55555b]">
                        <span>
                            {actorLabel}: {getActivityActorLabel(entry)}
                        </span>
                        <span>{formatActivityTimestamp(entry.createdAt)}</span>
                        <ChangeIndicator entry={entry} />
                    </div>
                </button>
            ))}
        </div>
    );
}
