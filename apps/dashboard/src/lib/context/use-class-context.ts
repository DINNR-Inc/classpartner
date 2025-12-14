/**
 * Hook and utilities for managing class context (reference materials)
 * Handles file upload, extraction, persistence, and deletion
 */

import * as React from "react";

// Types
export interface ContextSource {
    id: string;
    classId: string;
    fileName: string;
    fileHash: string;
    uploadedAt: number;
    metadata?: {
        size?: number;
        chunkCount?: number;
        mimeType?: string;
    };
}

export interface UploadedFile {
    id: string;
    name: string;
    size: number;
    type: string;
    uploadedAt: string;
    status: "uploading" | "ready" | "error";
    errorMessage?: string;
    chunkCount?: number;
}

interface UseClassContextOptions {
    classId: string;
}

interface UseClassContextReturn {
    files: UploadedFile[];
    loading: boolean;
    uploading: boolean;
    error: string | null;
    refresh: () => Promise<void>;
    uploadFiles: (files: File[]) => Promise<void>;
    deleteFile: (fileId: string) => Promise<void>;
}

/**
 * Map a raw context source from the API to our display format
 */
function mapSourceToFile(source: ContextSource): UploadedFile {
    let chunkCount: number | undefined;
    let size: number | undefined;
    let mimeType: string | undefined;

    if (source.metadata) {
        chunkCount = source.metadata.chunkCount;
        size = source.metadata.size;
        mimeType = source.metadata.mimeType;
    }

    return {
        id: source.id,
        name: source.fileName,
        size: size ?? 0,
        type: mimeType ?? "application/octet-stream",
        uploadedAt: new Date(source.uploadedAt).toISOString(),
        status: "ready",
        chunkCount,
    };
}

/**
 * Extract text from various file types
 */
async function extractTextFromFile(file: File): Promise<string> {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

    // Text-based files
    if (file.type.startsWith('text/') || ['txt', 'md', 'markdown', 'text', 'csv', 'json'].includes(extension)) {
        return await file.text();
    }

    // PDF files
    if (extension === 'pdf' || file.type === 'application/pdf') {
        return await extractTextFromPdf(file);
    }

    // DOCX files (basic extraction)
    if (extension === 'docx' || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        return await extractTextFromDocx(file);
    }

    throw new Error('Unsupported file type. Supported formats: PDF, TXT, MD, JSON, CSV.');
}

/**
 * Extract text from PDF using pdfjs-dist
 */
async function extractTextFromPdf(file: File): Promise<string> {
    const pdfjsLib = await import('pdfjs-dist/webpack');
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    const buffer = await file.arrayBuffer();
    const uint8 = new Uint8Array(buffer);
    const pdf = await pdfjsLib.getDocument({ data: uint8 }).promise;

    const MAX_PAGES = 50;
    let text = '';
    const pageCount = Math.min(pdf.numPages, MAX_PAGES);

    for (let pageIndex = 1; pageIndex <= pageCount; pageIndex += 1) {
        const page = await pdf.getPage(pageIndex);
        const content = await page.getTextContent();
        const strings = (content.items as Array<{ str?: string }>)
            .map((item) => (typeof item.str === 'string' ? item.str : ''))
            .filter(Boolean);
        text += strings.join(' ') + '\n';
    }

    if (pdf.numPages > MAX_PAGES) {
        text += '\n[Document truncated - additional pages not included]';
    }

    return text;
}

/**
 * Extract text from DOCX
 * Note: DOCX extraction requires server-side processing with proper libraries.
 * For now, we'll throw an informative error suggesting PDF upload instead.
 */
async function extractTextFromDocx(file: File): Promise<string> {
    void file;
    // DOCX files are ZIP archives containing XML - proper parsing requires 
    // a library like mammoth or docx on the server side
    throw new Error(
        'DOCX files are not yet supported for direct upload. Please convert to PDF or text file first.'
    );
}

/**
 * Normalize whitespace in extracted text
 */
function normalizeText(text: string): string {
    return text
        .replace(/\r\n|\r/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

/**
 * Hook for managing class context files
 */
export function useClassContext({ classId }: UseClassContextOptions): UseClassContextReturn {
    const [files, setFiles] = React.useState<UploadedFile[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [uploading, setUploading] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const bridge = typeof window !== "undefined" ? window.classContext : undefined;
    const hasBridge = Boolean(bridge);

    // Refresh files from the backend
    const refresh = React.useCallback(async () => {
        if (!hasBridge || !bridge) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const response = await bridge.list(classId);

            if (response.success && response.sources) {
                setFiles(response.sources.map(mapSourceToFile));
                setError(null);
            } else {
                setError(response.error ?? "Failed to load files");
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            setError(message);
            console.error("[ClassContext] Failed to refresh:", err);
        } finally {
            setLoading(false);
        }
    }, [classId, hasBridge, bridge]);

    // Initial load
    React.useEffect(() => {
        void refresh();
    }, [refresh]);

    // Listen for removal events
    React.useEffect(() => {
        if (!bridge?.onRemoved) return;

        const unsubscribe = bridge.onRemoved((payload) => {
            if (payload.classId === classId) {
                setFiles((prev) => prev.filter((f) => f.id !== payload.sourceId));
            }
        });

        return unsubscribe;
    }, [classId, bridge]);

    // Upload files
    const uploadFiles = React.useCallback(async (selectedFiles: File[]) => {
        if (!hasBridge || !bridge || selectedFiles.length === 0) return;

        setUploading(true);
        setError(null);

        for (const file of selectedFiles) {
            const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

            // Add temporary entry with uploading status
            const tempEntry: UploadedFile = {
                id: tempId,
                name: file.name,
                size: file.size,
                type: file.type,
                uploadedAt: new Date().toISOString(),
                status: "uploading",
            };

            setFiles((prev) => [tempEntry, ...prev]);

            try {
                // Extract text from file
                const rawText = await extractTextFromFile(file);
                const normalizedText = normalizeText(rawText);

                if (!normalizedText) {
                    throw new Error("No readable text found in file");
                }

                // Upload to backend
                const response = await bridge.ingest({
                    classId,
                    fileName: file.name,
                    text: normalizedText,
                    metadata: {
                        mimeType: file.type,
                        originalSize: file.size,
                    },
                });

                if (!response.success) {
                    throw new Error(response.error ?? "Failed to upload file");
                }

                if (response.duplicate) {
                    // Remove temp entry, file already exists
                    setFiles((prev) => prev.filter((f) => f.id !== tempId));
                    setError(`${file.name} was already uploaded`);
                } else {
                    // Replace temp entry with real entry
                    setFiles((prev) =>
                        prev.map((f) =>
                            f.id === tempId
                                ? {
                                    ...f,
                                    id: response.sourceId ?? tempId,
                                    status: "ready" as const,
                                    chunkCount: response.segments,
                                }
                                : f
                        )
                    );
                }
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                setFiles((prev) =>
                    prev.map((f) =>
                        f.id === tempId
                            ? { ...f, status: "error" as const, errorMessage: message }
                            : f
                    )
                );
                console.error("[ClassContext] Upload failed:", err);
            }
        }

        setUploading(false);
        // Refresh to get accurate data from backend
        await refresh();
    }, [classId, hasBridge, bridge, refresh]);

    // Delete a file
    const deleteFile = React.useCallback(async (fileId: string) => {
        if (!hasBridge || !bridge) return;

        // Optimistic update
        setFiles((prev) =>
            prev.map((f) =>
                f.id === fileId ? { ...f, status: "uploading" as const } : f
            )
        );

        try {
            const response = await bridge.remove(classId, fileId);

            if (!response.success) {
                throw new Error(response.error ?? "Failed to delete file");
            }

            // Remove from state
            setFiles((prev) => prev.filter((f) => f.id !== fileId));
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            setFiles((prev) =>
                prev.map((f) =>
                    f.id === fileId
                        ? { ...f, status: "error" as const, errorMessage: message }
                        : f
                )
            );
            console.error("[ClassContext] Delete failed:", err);
        }
    }, [classId, hasBridge, bridge]);

    return {
        files,
        loading,
        uploading,
        error,
        refresh,
        uploadFiles,
        deleteFile,
    };
}
