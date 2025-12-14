import * as React from "react";
import { format } from "date-fns";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    ResponsiveContainer,
    Tooltip as RechartsTooltip,
    XAxis,
    YAxis,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ClassStats, Session } from "@/lib/types/class-dashboard";
import { useCssVarColor, useIsDarkMode } from "@/lib/ui/useThemeColors";

type AnalyticsPanelProps = {
    stats: ClassStats;
    sessions: Session[];
};

export function AnalyticsPanel({ stats, sessions }: AnalyticsPanelProps) {
    const primaryColor = useCssVarColor("--primary", "hsl(221 83% 53%)");
    const isDarkMode = useIsDarkMode();
    const axisTickColor = isDarkMode ? "rgba(226, 232, 240, 0.92)" : "rgba(15, 23, 42, 0.88)";
    const axisStrokeColor = isDarkMode ? "rgba(148, 163, 184, 0.5)" : "rgba(100, 116, 139, 0.6)";
    const lengthBuckets = React.useMemo(() => {
        const buckets: Record<string, number> = {
            "<30": 0,
            "30-60": 0,
            "60-90": 0,
            ">90": 0,
        };
        sessions.forEach((session) => {
            const minutes = session.durationMinutes;
            if (minutes < 30) buckets["<30"] += 1;
            else if (minutes < 60) buckets["30-60"] += 1;
            else if (minutes <= 90) buckets["60-90"] += 1;
            else buckets[">90"] += 1;
        });
        return Object.entries(buckets).map(([range, count]) => ({ range, count }));
    }, [sessions]);

    const weeklyData = stats.weeklyTimeSeries.map((point) => ({
        week: format(new Date(point.date), "dd MMM"),
        minutes: point.minutes,
        hours: Math.round((point.minutes / 60) * 10) / 10,
    }));

    return (
        <div className="grid gap-6 xl:grid-cols-2">
            <Card className="border-border">
                <CardHeader>
                    <CardTitle className="text-lg">Time spent by week</CardTitle>
                    <CardDescription>Hours captured in the past eight weeks</CardDescription>
                </CardHeader>
                <CardContent className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={weeklyData}>
                            <defs>
                                <linearGradient id="analyticsArea" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={primaryColor} stopOpacity={0.25} />
                                    <stop offset="95%" stopColor={primaryColor} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <XAxis
                                dataKey="week"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 12, fill: axisTickColor }}
                                stroke={axisStrokeColor}
                            />
                            <YAxis hide />
                            <RechartsTooltip
                                content={({ payload }) => {
                                    if (!payload?.length) return null;
                                    return (
                                        <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-sm">
                                            <p>{payload[0].payload.week}</p>
                                            <p className="font-medium">{payload[0].payload.hours} h</p>
                                        </div>
                                    );
                                }}
                            />
                            <Area type="monotone" dataKey="hours" stroke={primaryColor} fill="url(#analyticsArea)" strokeWidth={2} />
                        </AreaChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            <Card className="border-border">
                <CardHeader>
                    <CardTitle className="text-lg">Session length distribution</CardTitle>
                    <CardDescription>Number of sessions that fall into each duration bracket</CardDescription>
                </CardHeader>
                <CardContent className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={lengthBuckets}>
                            <XAxis
                                dataKey="range"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: axisTickColor }}
                                stroke={axisStrokeColor}
                            />
                            <YAxis
                                allowDecimals={false}
                                tick={{ fill: axisTickColor }}
                                tickLine={false}
                                axisLine={{ stroke: axisStrokeColor }}
                            />
                            <RechartsTooltip
                                cursor={{ fill: "hsl(var(--muted)/40%)" }}
                                content={({ payload }) => {
                                    if (!payload?.length) return null;
                                    return (
                                        <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-sm">
                                            <p>{payload[0].payload.range}</p>
                                            <p className="font-medium">{payload[0].payload.count} session(s)</p>
                                        </div>
                                    );
                                }}
                            />
                            <Bar dataKey="count" fill={primaryColor} radius={[6, 6, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            <Card className="border-border xl:col-span-2">
                <CardHeader>
                    <CardTitle className="text-lg">Activity heatmap</CardTitle>
                    <CardDescription>Daily minutes spent transcribing</CardDescription>
                </CardHeader>
                <CardContent className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
                    Heatmap visualisations are coming soon. For now, review the weekly activity and session distribution charts above.
                </CardContent>
            </Card>
        </div>
    );
}
