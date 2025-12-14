import * as React from "react";
import { Eye, FileIcon, Loader2, Trash2 } from "lucide-react";

import FileUpload from "@/components/kokonutui/file-upload";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useClassContext, type UploadedFile } from "@/lib/context/use-class-context";
import { cn } from "@/lib/utils";
import { formatRelative } from "./shared";

type ContextPanelProps = {
    classId: string;
    canEdit: boolean;
    initialInstructions?: string;
    onSaveInstructions: (text: string) => Promise<void>;
};

export function ContextPanel({ classId, canEdit, initialInstructions = "", onSaveInstructions }: ContextPanelProps) {
    const [instructions, setInstructions] = React.useState(initialInstructions);
    const [feedback, setFeedback] = React.useState<string | null>(null);
    const [isSaving, setIsSaving] = React.useState(false);

    // Preview modal state
    const [previewFile, setPreviewFile] = React.useState<UploadedFile | null>(null);
    const [previewContent, setPreviewContent] = React.useState<string>("");
    const [previewLoading, setPreviewLoading] = React.useState(false);
    const [previewLineCount, setPreviewLineCount] = React.useState(0);

    // Use the class context hook for real file persistence
    const { files, loading, uploading, error, uploadFiles, deleteFile } = useClassContext({ classId });

    const handleFilesSelected = async (selectedFiles: File[]) => {
        if (!canEdit || selectedFiles.length === 0) return;
        try {
            await uploadFiles(selectedFiles);
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            setFeedback(`Upload failed: ${message}`);
            setTimeout(() => setFeedback(null), 3000);
        }
    };

    const handleDeleteFile = async (fileId: string) => {
        if (!canEdit) return;
        try {
            await deleteFile(fileId);
            setFeedback("File removed");
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            setFeedback(`Failed to remove file: ${message}`);
        }
        setTimeout(() => setFeedback(null), 2000);
    };

    const handleViewFile = async (file: UploadedFile) => {
        setPreviewFile(file);
        setPreviewLoading(true);
        setPreviewContent("");
        setPreviewLineCount(0);

        try {
            // @ts-expect-error - window.classContext is injected via the preload bridge at runtime
            const bridge = typeof window !== "undefined" ? window.classContext : undefined;
            if (!bridge?.getContent) {
                throw new Error("Preview not available in this environment");
            }

            const response = await bridge.getContent(file.id);
            if (!response.success) {
                throw new Error(response.error ?? "Failed to load content");
            }

            setPreviewContent(response.content ?? "");
            setPreviewLineCount(response.lineCount ?? 0);
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            setPreviewContent(`Error loading content: ${message}`);
        } finally {
            setPreviewLoading(false);
        }
    };

    const closePreview = () => {
        setPreviewFile(null);
        setPreviewContent("");
        setPreviewLineCount(0);
    };

    const formatFileSize = (bytes: number) => {
        if (bytes === 0) return "0 B";
        const k = 1024;
        const sizes = ["B", "KB", "MB", "GB"];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
    };

    const getFileIcon = (type: string) => {
        if (type.includes("pdf")) return "📄";
        if (type.includes("word") || type.includes("document")) return "📝";
        if (type.includes("image")) return "🖼️";
        if (type.includes("spreadsheet") || type.includes("excel")) return "📊";
        if (type.includes("presentation") || type.includes("powerpoint")) return "📽️";
        if (type.includes("text") || type.includes("markdown")) return "📃";
        return "📁";
    };

    // Show error feedback
    React.useEffect(() => {
        if (error) {
            setFeedback(error);
            setTimeout(() => setFeedback(null), 4000);
        }
    }, [error]);

    return (
        <>
            <div className="space-y-8">
                {/* Custom Instructions */}
                <div className="space-y-4">
                    <div>
                        <h2 className="text-2xl font-light mb-1" style={{ fontFamily: '"Work Sans", sans-serif' }}>
                            Custom Instructions
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Set specific guidelines for how the AI should respond to queries about this class.
                        </p>
                    </div>

                    <Textarea
                        placeholder="e.g., This is a graduate-level course on machine learning. Focus on mathematical rigor and provide proofs when relevant. Use LaTeX notation for equations..."
                        value={instructions}
                        onChange={(e) => setInstructions(e.target.value)}
                        disabled={!canEdit}
                        className="min-h-[120px] rounded-xl resize-none text-sm leading-relaxed bg-card border-border"
                    />

                    <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                            {instructions.length} characters
                        </p>
                        {instructions.trim() && (
                            <Button
                                variant="outline"
                                size="sm"
                                className="rounded-full text-xs"
                                disabled={!canEdit || isSaving}
                                onClick={async () => {
                                    if (isSaving) return;
                                    setIsSaving(true);
                                    try {
                                        await onSaveInstructions(instructions);
                                        setFeedback("Instructions saved");
                                    } catch {
                                        setFeedback("Failed to save");
                                    } finally {
                                        setIsSaving(false);
                                        setTimeout(() => setFeedback(null), 2000);
                                    }
                                }}
                            >
                                Save changes
                            </Button>
                        )}
                    </div>
                </div>

                {/* Feedback Toast */}
                {feedback && (
                    <div className={cn(
                        "flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm",
                        feedback.includes("failed") || feedback.includes("Failed") || feedback.includes("error")
                            ? "bg-destructive/10 text-destructive"
                            : "bg-primary/10 text-primary"
                    )}>
                        {uploading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : feedback.includes("failed") || feedback.includes("Failed") ? (
                            <span>✗</span>
                        ) : (
                            <span>✓</span>
                        )}
                        <span>{feedback}</span>
                    </div>
                )}

                {/* Files Section */}
                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-2xl font-light" style={{ fontFamily: '"Work Sans", sans-serif' }}>
                                Reference Materials
                            </h2>
                            <p className="text-sm text-muted-foreground mt-1">
                                Upload lecture notes, slides, or documents to enhance AI responses for this class.
                            </p>
                        </div>
                        <span className="text-sm text-muted-foreground">
                            {loading ? (
                                <Loader2 className="h-4 w-4 animate-spin inline-block" />
                            ) : (
                                `${files.length} ${files.length === 1 ? "file" : "files"}`
                            )}
                        </span>
                    </div>

                    {/* File Upload Component */}
                    {canEdit && (
                        <FileUpload
                            onUploadSuccess={async (file) => {
                                await handleFilesSelected([file]);
                            }}
                            acceptedFileTypes={[".pdf", ".txt", ".md", ".csv", ".json"]}
                            maxFileSize={50 * 1024 * 1024}
                            uploadDelay={0}
                            className="max-w-full"
                        />
                    )}

                    {/* Files List */}
                    {loading ? (
                        <div className="rounded-xl border-2 border-dashed border-border bg-muted/10 px-6 py-12 text-center">
                            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                            <p className="mt-4 text-sm text-muted-foreground">
                                Loading reference materials...
                            </p>
                        </div>
                    ) : files.length > 0 ? (
                        <div className="rounded-xl border-2 border-border bg-card overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.1)]">
                            <div className="divide-y divide-border/50">
                                {files.map((file) => (
                                    <div
                                        key={file.id}
                                        className={cn(
                                            "flex items-center justify-between px-5 py-4 transition-colors group",
                                            file.status === "uploading" && "opacity-60",
                                            file.status === "error" && "bg-destructive/5",
                                            file.status === "ready" && "hover:bg-muted/20"
                                        )}
                                    >
                                        <div className="flex items-center gap-4 min-w-0 flex-1">
                                            <div className={cn(
                                                "flex h-10 w-10 items-center justify-center rounded-lg text-lg",
                                                file.status === "error" ? "bg-destructive/10" : "bg-muted/50"
                                            )}>
                                                {file.status === "uploading" ? (
                                                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                                                ) : (
                                                    getFileIcon(file.type)
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="font-medium text-foreground truncate">{file.name}</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    {file.status === "uploading" ? (
                                                        "Uploading..."
                                                    ) : file.status === "error" ? (
                                                        <span className="text-destructive">{file.errorMessage ?? "Upload failed"}</span>
                                                    ) : (
                                                        <>
                                                            {formatFileSize(file.size)}
                                                            {file.chunkCount && ` • ${file.chunkCount} snippets`}
                                                            {" • "}
                                                            {formatRelative(file.uploadedAt)}
                                                        </>
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                        <div className={cn(
                                            "flex items-center gap-1 flex-shrink-0 transition-opacity",
                                            file.status === "ready" ? "opacity-0 group-hover:opacity-100" : "opacity-100"
                                        )}>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8"
                                                onClick={() => handleViewFile(file)}
                                                disabled={file.status !== "ready"}
                                                title="View extracted content"
                                            >
                                                <Eye className="h-4 w-4 text-muted-foreground" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8"
                                                disabled={!canEdit || file.status === "uploading"}
                                                onClick={() => handleDeleteFile(file.id)}
                                                title="Delete file"
                                            >
                                                {file.status === "uploading" ? (
                                                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                                ) : (
                                                    <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive transition-colors" />
                                                )}
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : !canEdit ? (
                        <div className="rounded-xl border-2 border-dashed border-border bg-muted/10 px-6 py-12 text-center">
                            <FileIcon className="mx-auto h-10 w-10 text-muted-foreground/40" />
                            <p className="mt-4 text-sm text-muted-foreground">
                                No reference materials uploaded yet
                            </p>
                        </div>
                    ) : null}

                    {/* Quick Stats */}
                    {files.length > 0 && (
                        <div className="text-center">
                            <p className="text-xs text-muted-foreground">
                                {files.length} {files.length === 1 ? "file" : "files"} • {
                                    formatFileSize(files.reduce((acc, f) => acc + f.size, 0))
                                } total
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Preview Modal */}
            <Dialog open={!!previewFile} onOpenChange={(open) => !open && closePreview()}>
                <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col p-0 gap-0">
                    <DialogHeader className="px-6 py-4 border-b border-border flex-shrink-0">
                        <DialogTitle className="text-lg font-semibold truncate pr-8">
                            {previewFile?.name}
                        </DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground flex items-center gap-2">
                            {previewFile && (
                                <>
                                    <span>{formatFileSize(previewFile.size)}</span>
                                    <span>•</span>
                                    <span>{previewLineCount} lines</span>
                                    <span>•</span>
                                    <span className="text-yellow-500/80">Formatting may be inconsistent from source</span>
                                </>
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex-1 overflow-auto bg-zinc-900 dark:bg-zinc-950">
                        {previewLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                            </div>
                        ) : (
                            <pre className="p-6 text-sm text-zinc-200 font-mono whitespace-pre-wrap leading-relaxed">
                                {previewContent}
                            </pre>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
