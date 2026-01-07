"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  BookOpen,
  NotebookPen,
  FileText,
  Home,
  Mic,
  Settings,
  FolderOpen,
  Sparkles,
  Plus,
  Loader2
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useDashboardData } from "@/lib/dashboard/provider";
import { useClasses } from "@/lib/classes/provider";
import { useTranscriptionLauncher } from "@/lib/transcription/use-launcher";
import { Skeleton } from "@/components/ui/skeleton";

export function CommandSearch() {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [isSearching, setIsSearching] = React.useState(false);
  const router = useRouter();
  const { transcriptions } = useDashboardData();
  const { classes } = useClasses();
  const { launch } = useTranscriptionLauncher();
  const parentRef = React.useRef<HTMLDivElement>(null);

  // Debounce search input
  React.useEffect(() => {
    setIsSearching(true);
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setIsSearching(false);
    }, 200);

    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const showSearchResults = debouncedSearch.length > 0;

  // Filter items - search ALL items, don't limit
  const filteredClasses = React.useMemo(() => {
    if (!showSearchResults) return [];
    const query = debouncedSearch.toLowerCase();

    return classes.filter((cls) =>
      cls.code.toLowerCase().includes(query) ||
      cls.name.toLowerCase().includes(query)
    );
  }, [classes, debouncedSearch, showSearchResults]);

  const filteredTranscriptions = React.useMemo(() => {
    if (!showSearchResults) return [];
    const query = debouncedSearch.toLowerCase();

    return transcriptions.filter((t) =>
      t.title.toLowerCase().includes(query) ||
      (t.summary && t.summary.toLowerCase().includes(query))
    );
  }, [transcriptions, debouncedSearch, showSearchResults]);

  // Virtualize the transcriptions
  const rowVirtualizer = useVirtualizer({
    count: filteredTranscriptions.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 60,
    overscan: 5,
  });

  const handleSelect = (callback: () => void) => {
    setOpen(false);
    callback();
  };

  const handleNavigation = (path: string) => {
    setOpen(false);
    router.push(path);
  };

  const handleStartTranscription = () => {
    setOpen(false);
    launch();
  };

  return (
    <>
      <button
        id="command-search-trigger"
        onClick={() => setOpen(true)}
        className="flex-1 max-w-md flex items-center gap-2 px-3 h-9 rounded-full border border-input bg-background text-sm text-muted-foreground hover:bg-secondary transition-colors"
      >
        <span>Search transcripts, classes...</span>
        <kbd className="ml-auto pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
          <span className="text-xs">⌘</span>K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search pages, actions, transcripts, classes..."
          value={search}
          onValueChange={setSearch}
        />
        {isSearching && search.length > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground border-b">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Searching...</span>
          </div>
        )}
        <CommandList ref={parentRef}>
          {!showSearchResults && (
            <>
              <CommandEmpty>No results found.</CommandEmpty>

              <CommandGroup heading="Actions">
                <CommandItem
                  onSelect={() => handleSelect(handleStartTranscription)}
                  keywords={["record", "capture", "audio", "lecture"]}
                >
                  <Mic className="h-4 w-4" />
                  <span>Start Transcription</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => handleSelect(() => handleNavigation("/transcriptions/new"))}
                  keywords={["write", "add", "create"]}
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Manual Note</span>
                </CommandItem>
              </CommandGroup>

              <CommandSeparator />

              <CommandGroup heading="Pages">
                <CommandItem
                  onSelect={() => handleSelect(() => handleNavigation("/"))}
                  keywords={["dashboard"]}
                >
                  <Home className="h-4 w-4" />
                  <span>Home</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => handleSelect(() => handleNavigation("/transcriptions"))}
                  keywords={["all transcripts", "notes", "lectures"]}
                >
                  <FolderOpen className="h-4 w-4" />
                  <span>All Transcriptions</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => handleSelect(() => handleNavigation("/transcriptions/context"))}
                  keywords={["ai", "gemini", "context", "memory"]}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Model Context</span>
                </CommandItem>
                <CommandItem
                  onSelect={() => handleSelect(() => handleNavigation("/settings"))}
                  keywords={["preferences", "config"]}
                >
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </CommandItem>
              </CommandGroup>
            </>
          )}

          {showSearchResults && !isSearching && (
            <>
              {filteredClasses.length > 0 && (
                <>
                  <CommandSeparator />
                  <CommandGroup heading="Classes">
                    {filteredClasses.map((cls) => (
                      <CommandItem
                        key={`class-${cls.id}`}
                        onSelect={() => handleSelect(() => handleNavigation(`/classes/workspace?classId=${cls.id}`))}
                      >
                        <BookOpen className="h-4 w-4" />
                        <span>
                          {cls.code} — {cls.name}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}

              {filteredTranscriptions.length > 0 && (
                <>
                  <CommandSeparator />
                  <CommandGroup heading="Transcriptions">
                    <div
                      style={{
                        height: `${rowVirtualizer.getTotalSize()}px`,
                        width: '100%',
                        position: 'relative',
                      }}
                    >
                      {rowVirtualizer.getVirtualItems().map((virtualItem) => {
                        const t = filteredTranscriptions[virtualItem.index];
                        return (
                          <div
                            key={virtualItem.key}
                            style={{
                              position: 'absolute',
                              top: 0,
                              left: 0,
                              width: '100%',
                              height: `${virtualItem.size}px`,
                              transform: `translateY(${virtualItem.start}px)`,
                            }}
                          >
                            <CommandItem
                              value={`transcription-${t.id}-${t.title}`}
                              onSelect={() => handleSelect(() => handleNavigation(`/transcriptions/view?id=${t.id}`))}
                              className="flex items-center gap-3"
                            >
                              <NotebookPen className="h-4 w-4 flex-shrink-0" />
                              <div className="flex flex-col flex-1 min-w-0">
                                <span className="text-sm truncate">{t.title}</span>
                                {t.createdAt && (
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(t.createdAt).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                            </CommandItem>
                          </div>
                        );
                      })}
                    </div>
                  </CommandGroup>
                </>
              )}
            </>
          )}

          {showSearchResults && !isSearching && filteredClasses.length === 0 && filteredTranscriptions.length === 0 && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              No transcription results
            </div>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
