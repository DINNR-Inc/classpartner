"use client";

import * as React from "react";
import Link from "next/link";
import { format, parseISO, subDays, subMonths, isAfter } from "date-fns";
import { FolderOpen, Search, Clock, Calendar, Filter, Check, X, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDashboardData } from "@/lib/dashboard/provider";
import { useClasses } from "@/lib/classes/provider";
import { Badge } from "@/components/ui/badge";
import { getIconByName } from "@/components/classes/AppearanceEditor";
import { cn } from "@/lib/utils";

function formatDuration(minutes: number) {
  if (!minutes) return "—";
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  return `${hrs}h ${mins}m`;
}

type DateFilter = "all" | "today" | "week" | "month" | "3months";

const DATE_FILTER_OPTIONS: { value: DateFilter; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 days" },
  { value: "month", label: "Last 30 days" },
  { value: "3months", label: "Last 3 months" },
];

type SortOrder = "newest" | "oldest";

export default function TranscriptionsPage() {
  const { transcriptions } = useDashboardData();
  const { classes: activeClasses, archivedClasses } = useClasses();
  const [query, setQuery] = React.useState("");
  const [classFilter, setClassFilter] = React.useState<string>("all");
  const [dateFilter, setDateFilter] = React.useState<DateFilter>("all");
  const [sortOrder, setSortOrder] = React.useState<SortOrder>("newest");

  const allClasses = React.useMemo(
    () => [...activeClasses, ...archivedClasses],
    [activeClasses, archivedClasses]
  );

  const activeFilterCount = React.useMemo(() => {
    let count = 0;
    if (classFilter !== "all") count++;
    if (dateFilter !== "all") count++;
    return count;
  }, [classFilter, dateFilter]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const archivedClassIds = new Set(archivedClasses.map(cls => cls.id));
    const now = new Date();

    return transcriptions
      .filter((tx) => {
        // Filter by class
        if (classFilter !== "all") {
          if (tx.classId !== classFilter) return false;
        } else {
          if (tx.classId && archivedClassIds.has(tx.classId)) return false;
        }

        // Filter by date
        if (dateFilter !== "all") {
          const txDate = parseISO(tx.createdAt);
          let cutoffDate: Date;
          switch (dateFilter) {
            case "today":
              cutoffDate = subDays(now, 1);
              break;
            case "week":
              cutoffDate = subDays(now, 7);
              break;
            case "month":
              cutoffDate = subMonths(now, 1);
              break;
            case "3months":
              cutoffDate = subMonths(now, 3);
              break;
            default:
              cutoffDate = new Date(0);
          }
          if (!isAfter(txDate, cutoffDate)) return false;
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
      .sort((a, b) => {
        const timeA = parseISO(a.createdAt).getTime();
        const timeB = parseISO(b.createdAt).getTime();
        return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
      });
  }, [transcriptions, classFilter, dateFilter, sortOrder, query, allClasses, archivedClasses]);

  const clearFilters = () => {
    setClassFilter("all");
    setDateFilter("all");
    setSortOrder("newest");
  };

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
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search transcriptions..."
                className="pl-9 h-9 rounded-xl"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 rounded-xl gap-2"
                >
                  <Filter className="h-4 w-4" />
                  <span>Filter</span>
                  {activeFilterCount > 0 && (
                    <Badge variant="secondary" className="h-5 w-5 p-0 flex items-center justify-center text-xs rounded-full">
                      {activeFilterCount}
                    </Badge>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="start">
                {/* Class Filter */}
                <DropdownMenuLabel>Class</DropdownMenuLabel>
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() => setClassFilter("all")}
                    className="justify-between cursor-pointer"
                  >
                    <span>All classes</span>
                    {classFilter === "all" && <Check className="h-4 w-4" />}
                  </DropdownMenuItem>
                  {activeClasses.map((cls) => (
                    <DropdownMenuItem
                      key={cls.id}
                      onClick={() => setClassFilter(cls.id)}
                      className="justify-between cursor-pointer"
                    >
                      <span className="truncate">{cls.code} — {cls.name}</span>
                      {classFilter === cls.id && <Check className="h-4 w-4" />}
                    </DropdownMenuItem>
                  ))}
                  {archivedClasses.length > 0 && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">Archived</DropdownMenuLabel>
                      {archivedClasses.map((cls) => (
                        <DropdownMenuItem
                          key={cls.id}
                          onClick={() => setClassFilter(cls.id)}
                          className="justify-between cursor-pointer"
                        >
                          <span className="truncate">{cls.code} — {cls.name}</span>
                          {classFilter === cls.id && <Check className="h-4 w-4" />}
                        </DropdownMenuItem>
                      ))}
                    </>
                  )}
                </DropdownMenuGroup>

                <DropdownMenuSeparator />

                {/* Date Filter */}
                <DropdownMenuLabel>Date</DropdownMenuLabel>
                <DropdownMenuGroup>
                  {DATE_FILTER_OPTIONS.map((option) => (
                    <DropdownMenuItem
                      key={option.value}
                      onClick={() => setDateFilter(option.value)}
                      className="justify-between cursor-pointer"
                    >
                      <span>{option.label}</span>
                      {dateFilter === option.value && <Check className="h-4 w-4" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>

                <DropdownMenuSeparator />

                {/* Sort Order */}
                <DropdownMenuLabel>Sort</DropdownMenuLabel>
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() => setSortOrder("newest")}
                    className="justify-between cursor-pointer"
                  >
                    <span>Newest first</span>
                    {sortOrder === "newest" && <Check className="h-4 w-4" />}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setSortOrder("oldest")}
                    className="justify-between cursor-pointer"
                  >
                    <span>Oldest first</span>
                    {sortOrder === "oldest" && <Check className="h-4 w-4" />}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            {activeFilterCount > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-xl"
                onClick={clearFilters}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          <Button
            asChild
            size="sm"
            className="h-9 rounded-xl gap-2"
          >
            <Link href="/transcriptions/new">
              <Plus className="h-4 w-4" />
              <span>New Transcription</span>
            </Link>
          </Button>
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
          <div className="rounded-xl border border-border overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-[1fr_180px_120px_100px] gap-4 px-4 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground bg-muted/30 border-b border-border">
              <span>Title</span>
              <span>Class</span>
              <span>Date</span>
              <span>Duration</span>
            </div>

            {/* Table Rows */}
            <div className="divide-y divide-border/50">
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
                    className="group block"
                  >
                    <div
                      className="relative grid grid-cols-[1fr_180px_120px_100px] gap-4 items-center px-4 py-4 hover:bg-muted/30 transition-all"
                      style={{
                        background: `linear-gradient(270deg, rgba(${accentRgb}, 0.12) 0%, rgba(${accentRgb}, 0.04) 15%, transparent 30%)`,
                      }}
                    >
                      {/* Title */}
                      <div className="min-w-0">
                        <p className="text-sm font-normal text-foreground group-hover:text-primary transition-colors truncate">
                          {tx.title}
                        </p>
                      </div>

                      {/* Class */}
                      <div className="flex items-center gap-2">
                        {classInfo ? (
                          <Badge
                            variant="secondary"
                            className="font-normal px-2.5 py-1 h-auto text-xs gap-1.5 rounded-full"
                            style={{
                              backgroundColor: `rgba(${accentRgb}, 0.15)`,
                              color: accentColor,
                              border: `1px solid rgba(${accentRgb}, 0.3)`
                            }}
                          >
                            {Icon && <Icon className="h-3.5 w-3.5" />}
                            {classInfo.code}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </div>

                      {/* Date */}
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>{format(txDate, "dd MMM yyyy")}</span>
                      </div>

                      {/* Duration */}
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{formatDuration(tx.durationMinutes)}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

