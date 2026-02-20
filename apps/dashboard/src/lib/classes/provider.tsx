"use client";

import * as React from "react";
import type { ClassMetadata } from "@/lib/types/class-dashboard";
import { trackEvent } from "@/lib/analytics/tracker";
import { EVENTS } from "@/lib/analytics/events";

export type ClassItem = {
  id: string;
  code: string;
  name: string;
  slug: string;
  /** Accent colour for the class card (hex format) */
  colour?: string;
  /** RGB values for the colour (e.g., "59, 130, 246") */
  colourRgb?: string;
  /** Icon name for the class card */
  icon?: string;
  /** optional count shown in UI; defaults to 0 when missing */
  transcriptions?: number;
  archived?: boolean;
  metadata?: ClassMetadata;
};

type ClassesContextValue = {
  ready: boolean;
  classes: ClassItem[];
  archivedClasses: ClassItem[];
  pinnedIds: string[];
  addClass: (item: ClassItem) => Promise<boolean>;
  renameClass: (id: string, patch: Pick<ClassItem, "code" | "name">) => void;
  updateClass: (id: string, patch: Partial<ClassItem>) => Promise<void>;
  deleteClass: (id: string) => Promise<{ success: boolean; error?: string }>;
  archiveClass: (id: string, archived?: boolean) => Promise<{ success: boolean; error?: string }>;
  togglePin: (id: string) => void;
  setClasses: React.Dispatch<React.SetStateAction<ClassItem[]>>;
  setPinnedIds: React.Dispatch<React.SetStateAction<string[]>>;
};

const LS_CLASSES = "cp_classes";
const LS_PINNED = "cp_pinned";

const ClassesContext = React.createContext<ClassesContextValue | undefined>(undefined);

type ClassesProviderProps = React.PropsWithChildren<{
  seed?: ClassItem[];
}>;

export function ClassesProvider({ children, seed = [] }: ClassesProviderProps) {
  const bridge = typeof window !== "undefined" ? window.transcriptStorage : undefined;
  const useBridge = Boolean(bridge);

  const [ready, setReady] = React.useState(false);
  const [allClasses, setAllClasses] = React.useState<ClassItem[]>([]);
  const [pinnedIds, setPinnedIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      let storedPins: string[] = [];
      let storedClasses: ClassItem[] | null = null;

      if (typeof window !== "undefined") {
        try {
          const rawPins = localStorage.getItem(LS_PINNED);
          if (rawPins) storedPins = JSON.parse(rawPins);
        } catch { }

        try {
          const rawClasses = localStorage.getItem(LS_CLASSES);
          if (rawClasses) storedClasses = JSON.parse(rawClasses);
        } catch { }
      }

      if (useBridge && bridge) {
        try {
          // One-time migration: if localStorage has classes, save them to SQLite
          // This ensures data is not lost when transitioning to SQLite as source of truth
          const migrationKey = "cp_classes_migration_done";
          const migrationDone = localStorage.getItem(migrationKey) === "true";

          if (!migrationDone && storedClasses?.length) {
            console.log("[ClassesProvider] Migrating", storedClasses.length, "classes to SQLite...");
            await Promise.all(
              storedClasses.map((item) =>
                bridge.saveClass(classItemToBridgePayload(item)).catch((error) => {
                  console.error("[ClassesProvider] Failed to migrate class to SQLite", error);
                })
              )
            );
            localStorage.setItem(migrationKey, "true");
            localStorage.removeItem(LS_CLASSES);
            console.log("[ClassesProvider] Migration complete");
          } else if (storedClasses?.length) {
            // Migration already done, just clear old localStorage data
            localStorage.removeItem(LS_CLASSES);
          }

          console.log("[ClassesProvider] Fetching classes from SQLite...");
          const response = await bridge.listClasses();
          console.log("[ClassesProvider] listClasses response:", response);
          let items: ClassItem[] =
            response?.success && Array.isArray(response.classes)
              ? response.classes.map(mapBridgeClassRecord)
              : [];
          console.log("[ClassesProvider] Loaded", items.length, "classes from database");

          if (items.length === 0 && seed.length) {
            await Promise.all(
              seed.map((item) =>
                bridge.saveClass(classItemToBridgePayload(item)).catch((error) => {
                  console.error("[ClassesProvider] Failed to seed class into SQLite", error);
                })
              )
            );
            const seeded = await bridge.listClasses();
            if (seeded?.success && Array.isArray(seeded.classes)) {
              items = seeded.classes.map(mapBridgeClassRecord);
            }
          }

          // Migrate existing classes without icons/colors
          const migrated = await migrateClassesWithDefaults(items, bridge);
          if (migrated.length > 0) {
            items = migrated;
          }

          if (!cancelled) {
            setAllClasses(items);
          }
        } catch (error) {
          console.error("[ClassesProvider] Failed to load classes from SQLite:", error);
          if (!cancelled) {
            setAllClasses(storedClasses ?? seed);
          }
        }
      } else {
        // Migrate localStorage classes without icons/colors
        const classes = storedClasses ?? seed;
        const migrated = migrateClassesWithDefaultsSync(classes);
        if (!cancelled) {
          setAllClasses(migrated);
        }
      }

      if (!cancelled) {
        setPinnedIds(storedPins);
        setReady(true);
      }
    };

    hydrate();
    return () => {
      cancelled = true;
    };
  }, [bridge, seed, useBridge]);

  React.useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(LS_PINNED, JSON.stringify(pinnedIds));
      if (!useBridge) {
        localStorage.setItem(LS_CLASSES, JSON.stringify(allClasses));
      }
    } catch (error) {
      console.warn("[ClassesProvider] Failed to persist classes", error);
    }
  }, [allClasses, pinnedIds, ready, useBridge]);

  const activeClasses = React.useMemo(
    () => allClasses.filter((cls) => !cls.archived),
    [allClasses]
  );

  const archivedClasses = React.useMemo(
    () => allClasses.filter((cls) => cls.archived),
    [allClasses]
  );

  const addClass = React.useCallback(
    async (item: ClassItem): Promise<boolean> => {
      console.log("[ClassesProvider] addClass called:", item);
      const nextItem: ClassItem = { ...item, archived: Boolean(item.archived) };

      if (useBridge && bridge) {
        console.log("[ClassesProvider] Saving class to SQLite...");
        try {
          const res = await bridge.saveClass(classItemToBridgePayload(nextItem));
          console.log("[ClassesProvider] saveClass response:", res);
          if (res?.success && res.class) {
            const mapped = mapBridgeClassRecord(res.class);
            setAllClasses((prev) => [...prev, mapped]);
            // Track class creation only after successful save
            trackEvent(EVENTS.CLASS_CREATED, {
              class_id: mapped.id,
              class_code: mapped.code,
              has_custom_color: !!mapped.colour,
              has_custom_icon: !!mapped.icon,
            });
            return true;
          } else {
            console.error("[ClassesProvider] Save failed:", res?.error);
            return false;
          }
        } catch (error) {
          console.error("[ClassesProvider] Failed to save class:", error);
          return false;
        }
      } else {
        // Fallback: add to local state only (no database)
        console.warn("[ClassesProvider] No bridge available, class not saved to database");
        setAllClasses((prev) => [...prev, nextItem]);
        trackEvent(EVENTS.CLASS_CREATED, {
          class_id: nextItem.id,
          class_code: nextItem.code,
          has_custom_color: !!nextItem.colour,
          has_custom_icon: !!nextItem.icon,
        });
        return true;
      }
    },
    [bridge, useBridge]
  );

  const renameClass = React.useCallback(
    (id: string, patch: Pick<ClassItem, "code" | "name">) => {
      let nextClass: ClassItem | null = null;
      setAllClasses((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const updated: ClassItem = {
            ...c,
            ...patch,
            slug: slugify(`${patch.code ?? c.code}-${patch.name ?? c.name}`),
          };
          nextClass = updated;
          return updated;
        })
      );

      if (useBridge && bridge && nextClass) {
        bridge
          .saveClass(classItemToBridgePayload(nextClass))
          .then((res) => {
            if (res?.success && res.class) {
              const mapped = mapBridgeClassRecord(res.class);
              setAllClasses((prev) => prev.map((cls) => (cls.id === mapped.id ? mapped : cls)));
            }
          })
          .catch((error) => console.error("[ClassesProvider] Failed to rename class:", error));
      }
    },
    [bridge, useBridge]
  );

  const updateClass = React.useCallback(
    async (id: string, patch: Partial<ClassItem>) => {
      let nextClass: ClassItem | null = null;
      setAllClasses((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;

          let newSlug = c.slug;
          if (patch.code || patch.name) {
            const newCode = patch.code ?? c.code;
            const newName = patch.name ?? c.name;
            newSlug = slugify(`${newCode}-${newName}`);
          }

          const updated: ClassItem = {
            ...c,
            ...patch,
            slug: newSlug,
            metadata: {
              ...c.metadata,
              ...(patch.metadata || {}),
            }
          };
          nextClass = updated;
          return updated;
        })
      );

      if (useBridge && bridge && nextClass) {
        try {
          const res = await bridge.saveClass(classItemToBridgePayload(nextClass));
          if (res?.success && res.class) {
            const mapped = mapBridgeClassRecord(res.class);
            setAllClasses((prev) => prev.map((cls) => (cls.id === mapped.id ? mapped : cls)));
          }
        } catch (error) {
          console.error("[ClassesProvider] Failed to update class:", error);
        }
      }

      // Track class update
      trackEvent(EVENTS.CLASS_UPDATED, {
        class_id: id,
        changed_fields: Object.keys(patch),
      });
    },
    [bridge, useBridge]
  );

  const deleteClass = React.useCallback(
    async (id: string): Promise<{ success: boolean; error?: string }> => {
      console.log("[ClassesProvider] deleteClass called with id:", id);
      console.log("[ClassesProvider] useBridge:", useBridge, "bridge:", !!bridge);

      if (useBridge && bridge) {
        try {
          console.log("[ClassesProvider] Calling bridge.deleteClass...");
          const response = await bridge.deleteClass(id);
          console.log("[ClassesProvider] bridge.deleteClass response:", response);
          if (!response?.success) {
            const message = response?.error ?? "Failed to delete class";
            console.error("[ClassesProvider] Delete failed:", message);
            return { success: false, error: message };
          }
          console.log("[ClassesProvider] Delete successful in database");
        } catch (error) {
          console.error("[ClassesProvider] Failed to delete class:", error);
          return { success: false, error: error instanceof Error ? error.message : String(error) };
        }
      } else {
        console.warn("[ClassesProvider] No bridge available, only updating local state");
      }

      console.log("[ClassesProvider] Updating local state to remove class", id);
      setAllClasses((prev) => prev.filter((c) => c.id !== id));
      setPinnedIds((prev) => prev.filter((pid) => pid !== id));

      // Track class deletion
      trackEvent(EVENTS.CLASS_DELETED, {
        class_id: id,
      });

      return { success: true };
    },
    [bridge, useBridge]
  );

  const archiveClass = React.useCallback(
    async (id: string, archived: boolean = true): Promise<{ success: boolean; error?: string }> => {
      let mapped: ClassItem | null = null;
      if (useBridge && bridge?.archiveClass) {
        try {
          const response = await bridge.archiveClass(id, archived);
          if (!response?.success) {
            const message = response?.error ?? "Failed to update class";
            return { success: false, error: message };
          }
          if (response.class) {
            mapped = mapBridgeClassRecord(response.class as Record<string, unknown>);
          }
        } catch (error) {
          console.error("[ClassesProvider] Failed to archive class:", error);
          return { success: false, error: error instanceof Error ? error.message : String(error) };
        }
      }

      setAllClasses((prev) => {
        const next = prev.map((cls) =>
          cls.id === id ? mapped ?? { ...cls, archived } : cls
        );
        return next;
      });

      if (archived) {
        setPinnedIds((prev) => prev.filter((pid) => pid !== id));
      }

      // Track class archival or restoration
      if (archived) {
        trackEvent(EVENTS.CLASS_ARCHIVED, {
          class_id: id,
          is_archived: true,
        });
      } else {
        trackEvent(EVENTS.CLASS_RESTORED, {
          class_id: id,
        });
      }

      return { success: true };
    },
    [bridge, useBridge]
  );

  const togglePin = React.useCallback(
    (id: string) =>
      setPinnedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    []
  );

  React.useEffect(() => {
    if (!ready) return;
    setPinnedIds((prev) => prev.filter((id) => activeClasses.some((cls) => cls.id === id)));
  }, [activeClasses, ready]);

  const value: ClassesContextValue = {
    ready,
    classes: activeClasses,
    archivedClasses,
    pinnedIds,
    addClass,
    renameClass,
    deleteClass,
    archiveClass,
    togglePin,
    setClasses: setAllClasses,
    setPinnedIds,
    updateClass,
  };

  return <ClassesContext.Provider value={value}>{children}</ClassesContext.Provider>;
}

export function useClasses() {
  const ctx = React.useContext(ClassesContext);
  if (!ctx) throw new Error("useClasses must be used within a ClassesProvider");
  return ctx;
}

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

// Helper to determine default icon based on class code/name
function getDefaultIcon(code: string, name: string): string {
  const classCode = code.toLowerCase();
  const className = name.toLowerCase();

  if (classCode.includes('sci') || className.includes('science') || classCode.includes('bio') || classCode.includes('chem') || classCode.includes('phys')) {
    return "Beaker";
  } else if (classCode.includes('math') || classCode.includes('calc') || classCode.includes('alg') || className.includes('math')) {
    return "Calculator";
  } else if (classCode.includes('geo') || classCode.includes('hist') || className.includes('geography') || className.includes('history')) {
    return "Globe";
  } else if (classCode.includes('art') || className.includes('art') || className.includes('design')) {
    return "Palette";
  } else if (classCode.includes('music') || className.includes('music')) {
    return "Music";
  } else if (classCode.includes('cs') || classCode.includes('comp') || className.includes('computer') || className.includes('programming')) {
    return "Code";
  } else if (className.includes('literature') || className.includes('english') || className.includes('language')) {
    return "BookOpen";
  }
  return "GraduationCap";
}

// Helper to generate default color based on ID
function getDefaultColor(id: string): { color: string; rgb: string } {
  const colors = [
    { color: '#3B82F6', rgb: '59, 130, 246' },   // blue
    { color: '#10B981', rgb: '16, 185, 129' },   // green
    { color: '#F59E0B', rgb: '245, 158, 11' },   // amber
    { color: '#EF4444', rgb: '239, 68, 68' },    // red
    { color: '#8B5CF6', rgb: '139, 92, 246' },   // violet
    { color: '#EC4899', rgb: '236, 72, 153' },   // pink
    { color: '#06B6D4', rgb: '6, 182, 212' },    // cyan
  ];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length] ?? colors[0];
}

// Synchronous migration for localStorage classes
function migrateClassesWithDefaultsSync(classes: ClassItem[]): ClassItem[] {
  return classes.map(cls => {
    const needsIcon = !cls.icon;
    const needsColor = !cls.colour || !cls.colourRgb;

    if (!needsIcon && !needsColor) {
      return cls;
    }

    const updates: Partial<ClassItem> = {};

    if (needsIcon) {
      updates.icon = getDefaultIcon(cls.code, cls.name);
    }

    if (needsColor) {
      const defaultColor = getDefaultColor(cls.id);
      updates.colour = defaultColor.color;
      updates.colourRgb = defaultColor.rgb;
    }

    return { ...cls, ...updates };
  });
}

// Async migration for SQLite classes with bridge
async function migrateClassesWithDefaults(
  classes: ClassItem[],
  bridge: { saveClass: (payload: Record<string, unknown>) => Promise<{ success: boolean; class?: Record<string, unknown>; error?: string }> }
): Promise<ClassItem[]> {
  const needsMigration = classes.filter(
    cls => !cls.icon || !cls.colour || !cls.colourRgb
  );

  if (needsMigration.length === 0) {
    return classes;
  }

  console.log(`[ClassesProvider] Migrating ${needsMigration.length} classes with default icons/colors...`);

  const migrated = classes.map(cls => {
    const needsIcon = !cls.icon;
    const needsColor = !cls.colour || !cls.colourRgb;

    if (!needsIcon && !needsColor) {
      return cls;
    }

    const updates: Partial<ClassItem> = {};

    if (needsIcon) {
      updates.icon = getDefaultIcon(cls.code, cls.name);
    }

    if (needsColor) {
      const defaultColor = getDefaultColor(cls.id);
      updates.colour = defaultColor.color;
      updates.colourRgb = defaultColor.rgb;
    }

    return { ...cls, ...updates };
  });

  // Save migrated classes back to database
  await Promise.all(
    migrated
      .filter(cls => needsMigration.some(m => m.id === cls.id))
      .map(cls =>
        bridge.saveClass(classItemToBridgePayload(cls)).catch((error: Error) => {
          console.error(`[ClassesProvider] Failed to save migrated class ${cls.id}:`, error);
        })
      )
  );

  console.log('[ClassesProvider] Migration complete');
  return migrated;
}

function classItemToBridgePayload(item: ClassItem) {
  const metadata: Record<string, unknown> = {
    ...(item.metadata as unknown as Record<string, unknown>),
    slug: item.slug,
    archived: item.archived ?? false,
  };

  if (typeof item.transcriptions === "number") {
    metadata.transcriptions = item.transcriptions;
  }

  // Store colourRgb in metadata for easy retrieval
  if (item.colourRgb) {
    metadata.colourRgb = item.colourRgb;
  }

  // Store icon in metadata
  if (item.icon) {
    metadata.icon = item.icon;
  }

  return {
    id: item.id,
    code: item.code || undefined,
    name: item.name,
    colour: item.colour || undefined,
    metadata,
    createdAt: Date.now(),
  };
}

function mapBridgeClassRecord(raw: Record<string, unknown>): ClassItem {
  const name = typeof raw.name === "string" ? raw.name : "Untitled class";
  const id = typeof raw.id === "string" ? raw.id : String(raw.id ?? slugify(name));
  const code = typeof raw.code === "string" ? raw.code : "";
  const colour = typeof raw.colour === "string" ? raw.colour : undefined;
  const metadata =
    raw.metadata && typeof raw.metadata === "object" && raw.metadata !== null ? (raw.metadata as Record<string, unknown>) : {};
  const slugFromMeta = typeof metadata.slug === "string" ? metadata.slug : undefined;
  const slug = slugFromMeta ?? slugify(`${code || name}-${id}`);
  const transcriptions =
    typeof metadata.transcriptions === "number" ? metadata.transcriptions : undefined;
  const archived = typeof metadata.archived === "boolean" ? metadata.archived : Boolean(metadata.archived);
  const colourRgb = typeof metadata.colourRgb === "string" ? metadata.colourRgb : undefined;
  const icon = typeof metadata.icon === "string" ? metadata.icon : undefined;

  return {
    id,
    code,
    name,
    slug,
    colour,
    colourRgb,
    icon,
    transcriptions,
    archived,
    metadata: metadata as unknown as ClassMetadata,
  };
}
