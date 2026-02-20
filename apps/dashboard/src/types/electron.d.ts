type UnknownRecord = Record<string, unknown>;

interface QAInteraction {
  id: string;
  sessionId: string;
  recordId?: string;
  timestamp: number;
  question: string;
  answer: string;
  context?: string;
  markerMs?: number;
  metadata?: UnknownRecord;
}

interface TranscriptionStorageBridge {
  getCurrentSession: () => Promise<{ sessionId: string | null; classId?: string | null; recordId?: string | null; startedAt?: number | null }>;
  getFullTranscript: (sessionId: string) => Promise<{ success: boolean; transcript?: string; session?: UnknownRecord; error?: string }>;
  getSegmentWindow: (options: UnknownRecord) => Promise<{ success: boolean; segments?: UnknownRecord[]; session?: UnknownRecord; error?: string }>;
  exportTranscript: (sessionId: string, format: string) => Promise<{ success: boolean; content?: unknown; filename?: string; isBinary?: boolean; error?: string }>;
  getSessions: (limit?: number) => Promise<{ success: boolean; sessions?: UnknownRecord[]; error?: string }>;
  getStats: () => Promise<{ success: boolean; stats?: UnknownRecord; error?: string }>;
  listClasses: () => Promise<{ success: boolean; classes?: UnknownRecord[]; error?: string }>;
  saveClass: (payload: UnknownRecord) => Promise<{ success: boolean; class?: UnknownRecord; error?: string }>;
  deleteClass: (classId: string) => Promise<{ success: boolean; error?: string }>;
  archiveClass: (classId: string, archived: boolean) => Promise<{ success: boolean; class?: UnknownRecord; error?: string }>;
  setActiveClass: (classId: string) => Promise<{ success: boolean; error?: string }>;
  listTranscriptions: (opts?: UnknownRecord) => Promise<{ success: boolean; records?: UnknownRecord[]; error?: string }>;
  saveTranscription: (payload: UnknownRecord) => Promise<{ success: boolean; record?: UnknownRecord; error?: string }>;
  getTranscription: (id: string) => Promise<{ success: boolean; record?: UnknownRecord; error?: string }>;
  deleteTranscription: (id: string) => Promise<{ success: boolean; error?: string }>;
  getQABySession: (sessionId: string) => Promise<{ success: boolean; interactions?: QAInteraction[]; error?: string }>;
  getQAByRecord: (recordId: string) => Promise<{ success: boolean; interactions?: QAInteraction[]; error?: string }>;
  saveNoteWithAI: (payload: { title: string; classId: string | null; text: string }) => Promise<{ success: boolean; record?: { id: string; title: string; sessionId: string }; segmentCount?: number; aiSuccess?: boolean; error?: string }>;
}

interface ModelContextBridge {
  get: () => Promise<{ success: boolean; settings?: UnknownRecord; error?: string }>;
  save: (settings: UnknownRecord) => Promise<{ success: boolean; error?: string }>;
}

interface TranscriptionControlBridge {
  start?: (
    meta?: { classId?: string | null; recordId?: string | null; title?: string | null }
  ) => Promise<{ success: boolean; error?: string } | void> | void;
}

interface ContextSource {
  id: string;
  classId: string;
  fileName: string;
  fileHash: string;
  uploadedAt: number;
  metadata?: {
    size?: number;
    chunkCount?: number;
    mimeType?: string;
    [key: string]: unknown;
  };
}

interface ClassContextBridge {
  list: (classId: string) => Promise<{ success: boolean; sources?: ContextSource[]; error?: string }>;
  ingest: (payload: {
    classId: string;
    fileName: string;
    text: string;
    metadata?: UnknownRecord;
  }) => Promise<{ success: boolean; sourceId?: string; segments?: number; duplicate?: boolean; error?: string }>;
  remove: (classId: string, sourceId: string) => Promise<{ success: boolean; error?: string }>;
  primer: (classId: string, limit?: number) => Promise<{ success: boolean; segments?: UnknownRecord[]; error?: string }>;
  getContent: (sourceId: string) => Promise<{ success: boolean; content?: string; segmentCount?: number; lineCount?: number; error?: string }>;
  onRemoved: (callback: (payload: { classId: string; sourceId: string }) => void) => () => void;
}

declare global {
  interface Window {
    transcriptStorage?: TranscriptionStorageBridge;
    modelContext?: ModelContextBridge;
    transcription?: TranscriptionControlBridge;
    classContext?: ClassContextBridge;
  }
}

export { };
