"use client";

import * as React from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowRight, FolderOpen, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDashboardData } from "@/lib/dashboard/provider";
import { useClasses } from "@/lib/classes/provider";
import { Badge } from "@/components/ui/badge";
import { getIconByName } from "@/components/classes/AppearanceEditor";

function formatDuration(minutes: number) {
  if (!minutes) return "—";
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  return `${hrs} hr ${mins} min`;
}

export default function TranscriptionsPage() {
  const { transcriptions } = useDashboardData();
  const { classes: activeClasses, archivedClasses } = useClasses();
  const [query, setQuery] = React.useState("");
  const [classFilter, setClassFilter] = React.useState<string>("all");

  const allClasses = React.useMemo(
    () => [...activeClasses, ...archivedClasses],
    [activeClasses, archivedClasses]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const archivedClassIds = new Set(archivedClasses.map(cls => cls.id));

    return transcriptions
      .filter((tx) => {
        // Filter by class
        if (classFilter !== "all") {
          // If a specific class is selected, only show that class
          if (tx.classId !== classFilter) return false;
        } else {
          // If "all" is selected, exclude archived classes
          if (tx.classId && archivedClassIds.has(tx.classId)) return false;
        }

        // Filter by search query
        if (!q) return true;
        const classMatch = allClasses.find((cls) => cls.id === tx.classId);
        const haystack = [
          tx.title,
          tx.summary ?? "",
          classMatch?.code ?? "",
          classMatch?.name ?? "",
          tx.tags?.join(" ") ?? "",
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => parseISO(b.createdAt).getTime() - parseISO(a.createdAt).getTime());
  }, [transcriptions, classFilter, query, allClasses, archivedClasses]);

  return (
    <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-1 py-4">
      <div className="space-y-2">
        <h1 className="text-2xl font-normal tracking-tight md:text-3xl" style={{ fontFamily: '"Work Sans", sans-serif' }}>
          Recent Transcriptions
        </h1>
        <p className="text-sm text-muted-foreground">
          Browse your captured sessions across all classes.
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search transcriptions..."
              className="pl-9 h-9 rounded-xl"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="h-9 w-full lg:w-[240px] rounded-xl">
              <SelectValue placeholder="Filter by class" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {activeClasses.length > 0 && (
                <>
                  <SelectSeparator />
                  <SelectGroup>
                    <SelectLabel>Active classes</SelectLabel>
                    {activeClasses.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id}>
                        {cls.code} — {cls.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </>
              )}
              {archivedClasses.length > 0 && (
                <>
                  <SelectSeparator />
                  <SelectGroup>
                    <SelectLabel>Archived classes</SelectLabel>
                    {archivedClasses.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id}>
                        {cls.code} — {cls.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </>
              )}
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
            <FolderOpen className="h-8 w-8 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">No transcripts found</p>
              <p className="text-xs text-muted-foreground">
                Try adjusting your filters or search query.
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border/50 rounded-xl border border-border bg-card overflow-hidden">
            {filtered.map((tx) => {
              const txDate = parseISO(tx.createdAt);
              const classInfo = allClasses.find((cls) => cls.id === tx.classId);
              const accentColor = classInfo?.colour || "#64748b";
              const accentRgb = classInfo?.colourRgb || "100, 116, 139";
              const Icon = classInfo?.icon ? getIconByName(classInfo.icon) : null;

              return (
                <Link
                  key={tx.id}
                  href={`/transcriptions/view?id=${tx.id}`}
                  className="flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors group"
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                        {tx.title}
                      </p>
                      <div className="flex items-center gap-3 mt-1">
                        {classInfo && (
                          <Badge
                            variant="secondary"
                            className="font-normal px-2 py-0.5 h-auto text-[10px] gap-1 rounded-full"
                            style={{
                              backgroundColor: `rgba(${accentRgb}, 0.1)`,
                              color: accentColor,
                              border: `1px solid rgba(${accentRgb}, 0.2)`
                            }}
                          >
                            {Icon && <Icon className="h-3 w-3" />}
                            {classInfo.code}
                          </Badge>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {format(txDate, "dd MMM yyyy")}
                        </p>
                        <span className="text-xs text-muted-foreground">·</span>
                        <p className="text-xs text-muted-foreground">
                          {formatDuration(tx.durationMinutes)}
                        </p>
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
