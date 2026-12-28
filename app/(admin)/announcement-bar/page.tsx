"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { formatApiError } from "@/lib/api-errors";
import { AdminAlert, AdminField, AdminPage, AdminSelect } from "@/components/admin-ui";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    useAnnouncementBar,
    useUpdateAnnouncementBar,
} from "@/hooks/use-announcement-bar";
import type {
    AnnouncementBackground,
    AnnouncementBarSettings,
    AnnouncementDirection,
    AnnouncementMessage,
} from "@/lib/types/announcement";
import type { AnnouncementAnimation } from "@/lib/types/announcement";

const animationLabels: Record<AnnouncementAnimation, string> = {
    slide: "Slide (messages slide in, one at a time)",
    fade: "Fade (messages fade in, one at a time)",
    marquee: "Continuous scroll (all messages scroll past)",
};

const directionLabels: Record<AnnouncementDirection, string> = {
    rtl: "Right to left",
    ltr: "Left to right",
};

const backgroundLabels: Record<AnnouncementBackground, string> = {
    solid: "Solid colour",
    sheen: "Shine sweep",
    gradient: "Colour flow",
};

const backgroundHints: Record<AnnouncementBackground, string> = {
    solid: "One flat colour, no background animation.",
    sheen: "A light gloss sweeps across the colour — like the sheen on a macOS headline.",
    gradient: "Two colours flow through each other, left to right, forever.",
};

/** Second colour used by the "Colour flow" background (same value the storefront uses). */
const GRADIENT_ACCENT = "#e5161d";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const MAX_MESSAGE_LENGTH = 220;

export default function AnnouncementBarPage() {
    const { data, isLoading, isError, error, refetch } = useAnnouncementBar();

    return (
        <AdminPage>
            <PageHeader
                title="Announcement Bar"
                description="The animated strip at the very top of every storefront page. This is the only place it is managed."
            />

            {isLoading ? (
                <Card>
                    <CardContent className="flex items-center gap-2 text-sm text-[#55555b]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading the announcement bar...
                    </CardContent>
                </Card>
            ) : isError ? (
                <AdminAlert title="Unable to load the announcement bar">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span>{error?.message || "The announcement API returned an error."}</span>
                        <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                            <RefreshCw className="h-4 w-4" />
                            Retry
                        </Button>
                    </div>
                </AdminAlert>
            ) : data ? (
                // No `key` here on purpose: remounting on every refetch would wipe the
                // "Saved" confirmation right after saving.
                <AnnouncementBarForm initialSettings={data} />
            ) : (
                <AdminAlert title="Unable to load the announcement bar">
                    The announcement API returned an empty response.
                </AdminAlert>
            )}
        </AdminPage>
    );
}

function AnnouncementBarForm({ initialSettings }: { initialSettings: AnnouncementBarSettings }) {
    const updateSettings = useUpdateAnnouncementBar();

    const [enabled, setEnabled] = useState(initialSettings.enabled);
    const [messages, setMessages] = useState<AnnouncementMessage[]>(
        initialSettings.messages.length > 0
            ? initialSettings.messages.map((message) => ({ ...message }))
            : [{ text: "", url: "" }],
    );
    const [animation, setAnimation] = useState(initialSettings.animation);
    const [direction, setDirection] = useState(initialSettings.direction);
    const [background, setBackground] = useState<AnnouncementBackground>(
        initialSettings.background ?? "sheen",
    );
    const [backgroundColor, setBackgroundColor] = useState(initialSettings.backgroundColor ?? "#178046");
    const [textColor, setTextColor] = useState(initialSettings.textColor ?? "#f2a93b");
    const [intervalSeconds, setIntervalSeconds] = useState(String(initialSettings.intervalSeconds));
    const [speedSeconds, setSpeedSeconds] = useState(String(initialSettings.speedSeconds));
    const [status, setStatus] = useState<{ tone: "success" | "danger"; message: string } | null>(null);

    const filledMessages = useMemo(
        () =>
            messages
                .map((message) => ({ text: message.text.trim(), url: (message.url ?? "").trim() }))
                .filter((message) => message.text.length > 0),
        [messages],
    );

    const validationError = useMemo(() => {
        if (enabled && filledMessages.length === 0) {
            return "Add at least one message, or switch the bar off.";
        }

        if (filledMessages.some((message) => message.text.length > MAX_MESSAGE_LENGTH)) {
            return `Each message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`;
        }

        const parsedInterval = Number(intervalSeconds);
        if (!Number.isFinite(parsedInterval) || parsedInterval < 2 || parsedInterval > 60) {
            return "Rotate interval must be between 2 and 60 seconds.";
        }

        const parsedSpeed = Number(speedSeconds);
        if (!Number.isFinite(parsedSpeed) || parsedSpeed < 6 || parsedSpeed > 60) {
            return "Scroll speed must be between 6 and 60 seconds.";
        }

        if (!HEX_COLOR.test(backgroundColor.trim()) || !HEX_COLOR.test(textColor.trim())) {
            return "Colours must be 6-digit hex values, for example #178046.";
        }

        return null;
    }, [enabled, filledMessages, intervalSeconds, speedSeconds, backgroundColor, textColor]);

    function updateMessage(index: number, patch: Partial<AnnouncementMessage>) {
        setMessages((current) =>
            current.map((message, messageIndex) =>
                messageIndex === index ? { ...message, ...patch } : message,
            ),
        );
    }

    function addMessage() {
        setMessages((current) => [...current, { text: "", url: "" }]);
    }

    function removeMessage(index: number) {
        setMessages((current) => current.filter((_, messageIndex) => messageIndex !== index));
    }

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (validationError) return;

        setStatus(null);

        try {
            await updateSettings.mutateAsync({
                singletonKey: "announcement_bar",
                enabled,
                messages: filledMessages,
                animation,
                direction,
                background,
                backgroundColor: backgroundColor.trim().toUpperCase(),
                textColor: textColor.trim().toUpperCase(),
                intervalSeconds: Number(intervalSeconds),
                speedSeconds: Number(speedSeconds),
            });
            setStatus({
                tone: "success",
                message: "Saved. The storefront picks this up within a minute.",
            });
        } catch (requestError) {
            const message = formatApiError(requestError, "Unable to save the announcement bar.");
            setStatus({ tone: "danger", message });
        }
    };

    // Same sweep direction as the storefront bar.
    const previewReverse = direction === "rtl" ? " reverse" : "";

    // Deliberately duplicates the storefront's buildBarStyle so what you see here
    // is what ships. Kept inline to avoid sharing code across the two apps.
    const previewStyle: CSSProperties =
        background === "sheen"
            ? {
                color: textColor,
                backgroundColor,
                backgroundImage: `linear-gradient(100deg, transparent 44%, rgba(255,255,255,0.32) 49%, rgba(255,225,229,0.8) 52%, rgba(255,255,255,0.28) 56%, transparent 62%), linear-gradient(${backgroundColor}, ${backgroundColor})`,
                backgroundSize: "260% 100%, 100% 100%",
                backgroundRepeat: "no-repeat, no-repeat",
                animation: `announcement-sheen 12s linear infinite${previewReverse}`,
            }
            : background === "gradient"
                ? {
                    color: textColor,
                    backgroundColor,
                    backgroundImage: `linear-gradient(90deg, ${backgroundColor}, ${GRADIENT_ACCENT}, ${backgroundColor}, ${GRADIENT_ACCENT}, ${backgroundColor})`,
                    backgroundSize: "300% 100%",
                    animation: `announcement-gradient 12s linear infinite${previewReverse}`,
                }
                : { color: textColor, backgroundColor };

    return (
        <form className="space-y-5" onSubmit={onSubmit}>
            {status ? <AdminAlert tone={status.tone}>{status.message}</AdminAlert> : null}
            {validationError && !status ? <AdminAlert tone="warning">{validationError}</AdminAlert> : null}

            <Card>
                <CardHeader>
                    <CardTitle>Bar preview</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    {enabled ? (
                        // Mirrors the storefront bar, including the animated background.
                        <div
                            className="flex h-9 items-center justify-center overflow-hidden rounded-lg px-4 text-center text-xs font-medium tracking-wide"
                            style={previewStyle}
                        >
                            <span className="truncate">
                                {filledMessages[0]?.text || "Your first message will appear here"}
                            </span>
                        </div>
                    ) : (
                        <div className="flex h-9 items-center justify-center rounded-lg border border-dashed border-[#e8e8e5] text-xs text-[#55555b]">
                            Bar is switched off — nothing shows on the storefront.
                        </div>
                    )}
                    <p className="text-xs text-[#55555b]">
                        {filledMessages.length > 1
                            ? `${filledMessages.length} messages · ${animationLabels[animation].split(" (")[0]} · ${animation === "marquee"
                                ? `one pass in ${speedSeconds}s`
                                : `every ${intervalSeconds}s`
                            } · ${directionLabels[direction]}`
                            : filledMessages.length === 1
                                ? "1 message (add more to make the bar rotate)"
                                : "No messages yet"}
                    </p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Messages</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                            type="checkbox"
                            checked={enabled}
                            onChange={(event) => setEnabled(event.target.checked)}
                        />
                        Show the announcement bar on the storefront
                    </label>

                    {messages.map((message, index) => (
                        <div
                            key={index}
                            className="grid gap-3 rounded-xl border border-[#e8e8e5] p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,200px)_auto] md:items-start"
                        >
                            <AdminField label={`Message ${index + 1}`}>
                                <Input
                                    value={message.text}
                                    placeholder="Free delivery on orders over ৳2,000 in Dhaka"
                                    maxLength={MAX_MESSAGE_LENGTH}
                                    onChange={(event) => updateMessage(index, { text: event.target.value })}
                                />
                            </AdminField>
                            <AdminField label="Link (optional)">
                                <Input
                                    value={message.url ?? ""}
                                    placeholder="/shop"
                                    onChange={(event) => updateMessage(index, { url: event.target.value })}
                                />
                            </AdminField>
                            <div className="flex items-end pt-1 md:h-16 md:items-center md:pt-6">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => removeMessage(index)}
                                    aria-label={`Remove message ${index + 1}`}
                                >
                                    <Trash2 className="h-4 w-4" />
                                    Remove
                                </Button>
                            </div>
                        </div>
                    ))}

                    <Button type="button" variant="outline" onClick={addMessage}>
                        <Plus className="h-4 w-4" />
                        Add message
                    </Button>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Colours &amp; background</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                    <AdminField label="Background">
                        <AdminSelect
                            value={background}
                            onChange={(event) =>
                                setBackground(event.target.value as AnnouncementBackground)
                            }
                        >
                            {(Object.keys(backgroundLabels) as AnnouncementBackground[]).map((value) => (
                                <option key={value} value={value}>
                                    {backgroundLabels[value]}
                                </option>
                            ))}
                        </AdminSelect>
                        <p className="text-xs text-[#55555b]">{backgroundHints[background]}</p>
                    </AdminField>
                    <AdminField label="Background colour">
                        <div className="flex items-center gap-2">
                            <input
                                type="color"
                                value={backgroundColor}
                                aria-label="Background colour"
                                onChange={(event) => setBackgroundColor(event.target.value.toUpperCase())}
                                className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-[#e8e8e5] bg-white p-1"
                            />
                            <Input
                                value={backgroundColor}
                                maxLength={7}
                                placeholder="#178046"
                                onChange={(event) => setBackgroundColor(event.target.value.toUpperCase())}
                            />
                        </div>
                        <p className="text-xs text-[#55555b]">
                            {background === "gradient"
                                ? `Flows into ${GRADIENT_ACCENT} and back.`
                                : "Brand green is #178046."}
                        </p>
                    </AdminField>
                    <AdminField label="Text colour">
                        <div className="flex items-center gap-2">
                            <input
                                type="color"
                                value={textColor}
                                aria-label="Text colour"
                                onChange={(event) => setTextColor(event.target.value.toUpperCase())}
                                className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-[#e8e8e5] bg-white p-1"
                            />
                            <Input
                                value={textColor}
                                maxLength={7}
                                placeholder="#f2a93b"
                                onChange={(event) => setTextColor(event.target.value.toUpperCase())}
                            />
                        </div>
                        <p className="text-xs text-[#55555b]">
                            Pick a light colour so the messages stay readable.
                        </p>
                    </AdminField>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Animation</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                    <AdminField label="Style">
                        <AdminSelect
                            value={animation}
                            onChange={(event) => setAnimation(event.target.value as AnnouncementAnimation)}
                        >
                            {(Object.keys(animationLabels) as AnnouncementAnimation[]).map((value) => (
                                <option key={value} value={value}>
                                    {animationLabels[value]}
                                </option>
                            ))}
                        </AdminSelect>
                    </AdminField>
                    <AdminField label="Direction">
                        <AdminSelect
                            value={direction}
                            onChange={(event) => setDirection(event.target.value as AnnouncementDirection)}
                        >
                            <option value="rtl">Right to left</option>
                            <option value="ltr">Left to right</option>
                        </AdminSelect>
                    </AdminField>
                    <AdminField label="Rotate Every (seconds)">
                        <Input
                            type="number"
                            min={2}
                            max={60}
                            value={intervalSeconds}
                            onChange={(event) => setIntervalSeconds(event.target.value)}
                        />
                        <p className="text-xs text-[#55555b]">Used by slide and fade.</p>
                    </AdminField>
                    <AdminField label="Scroll Speed (seconds)">
                        <Input
                            type="number"
                            min={6}
                            max={60}
                            value={speedSeconds}
                            onChange={(event) => setSpeedSeconds(event.target.value)}
                        />
                        <p className="text-xs text-[#55555b]">Time one full scroll pass takes.</p>
                    </AdminField>
                </CardContent>
            </Card>

            <div className="flex items-center gap-3">
                <Button type="submit" disabled={updateSettings.isPending || Boolean(validationError)}>
                    {updateSettings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Save Announcement Bar
                </Button>
                <span className="text-xs text-[#55555b]">
                    Blank message rows are ignored automatically.
                </span>
            </div>
        </form>
    );
}
