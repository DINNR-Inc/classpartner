import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ClassDashboardDetail } from "@/lib/types/class-dashboard";

type SettingsPanelProps = {
    detail: ClassDashboardDetail;
    onArchiveClass: () => void;
    onDeleteClass: () => void;
    onSaveSettings: (settings: { name: string; code: string; defaultLanguage: string; diarisation: boolean; autoNaming: string }) => Promise<void>;
    archiveBusy?: boolean;
    deleteBusy?: boolean;
};

export function SettingsPanel({ detail, onArchiveClass, onDeleteClass, onSaveSettings, archiveBusy = false, deleteBusy = false }: SettingsPanelProps) {
    const { classInfo, permissions } = detail;
    const [name, setName] = React.useState(classInfo.name);
    const [code, setCode] = React.useState(classInfo.code ?? "");
    const [language, setLanguage] = React.useState(classInfo.metadata?.defaultLanguage ?? "en");
    const [diarisation, setDiarisation] = React.useState(classInfo.metadata?.diarisation ?? true);
    const [autoNaming, setAutoNaming] = React.useState(classInfo.metadata?.autoNamingPattern ?? "{date} — {title}");
    const [feedback, setFeedback] = React.useState<string | null>(null);
    const [isSaving, setIsSaving] = React.useState(false);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!permissions.canEdit || isSaving) return;
        setIsSaving(true);
        setFeedback(null);
        try {
            await onSaveSettings({ name, code, defaultLanguage: language, diarisation, autoNaming });
            setFeedback("Settings saved.");
        } catch {
            setFeedback("Failed to save settings.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="w-full space-y-12">
            <form onSubmit={handleSubmit} className="space-y-12">
                {/* General Section */}
                <div className="space-y-6">
                    <div>
                        <h2 className="text-2xl font-light mb-1" style={{ fontFamily: '"Work Sans", sans-serif' }}>General</h2>
                        <p className="text-sm text-muted-foreground">Update the core details for this class.</p>
                    </div>

                    <div className="space-y-6">
                        <div className="flex items-center justify-between py-4 border-b border-border">
                            <div className="flex-1">
                                <Label htmlFor="class-name" className="text-sm font-normal">Name</Label>
                            </div>
                            <div className="flex-1 max-w-md">
                                <Input
                                    id="class-name"
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                    disabled={!permissions.canEdit}
                                    className="rounded-xl"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between py-4 border-b border-border">
                            <div className="flex-1">
                                <Label htmlFor="class-code" className="text-sm font-normal">Code</Label>
                            </div>
                            <div className="flex-1 max-w-md">
                                <Input
                                    id="class-code"
                                    value={code}
                                    onChange={(event) => setCode(event.target.value)}
                                    disabled={!permissions.canEdit}
                                    className="rounded-xl"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Defaults Section */}
                <div className="space-y-6">
                    <div>
                        <h2 className="text-2xl font-light mb-1" style={{ fontFamily: '"Work Sans", sans-serif' }}>Defaults</h2>
                        <p className="text-sm text-muted-foreground">Configure how new transcriptions behave.</p>
                    </div>

                    <div className="space-y-6">
                        <div className="flex items-center justify-between py-4 border-b border-border">
                            <div className="flex-1">
                                <Label htmlFor="class-language" className="text-sm font-normal">Default language</Label>
                            </div>
                            <div className="flex-1 max-w-md">
                                <Input
                                    id="class-language"
                                    value={language}
                                    onChange={(event) => setLanguage(event.target.value)}
                                    disabled={!permissions.canEdit}
                                    className="rounded-xl"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between py-4 border-b border-border">
                            <div className="flex-1">
                                <div>
                                    <p className="text-sm font-normal">Speaker diarisation</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">Separate speakers automatically in transcripts.</p>
                                </div>
                            </div>
                            <div className="flex-shrink-0">
                                <Switch checked={diarisation} onCheckedChange={setDiarisation} disabled={!permissions.canEdit} />
                            </div>
                        </div>

                        <div className="flex items-center justify-between py-4 border-b border-border">
                            <div className="flex-1">
                                <Label htmlFor="auto-naming" className="text-sm font-normal">Auto naming pattern</Label>
                                <p className="text-xs text-muted-foreground mt-0.5">Use tokens like {'{date}'} or {'{title}'}.</p>
                            </div>
                            <div className="flex-1 max-w-md">
                                <Input
                                    id="auto-naming"
                                    value={autoNaming}
                                    onChange={(event) => setAutoNaming(event.target.value)}
                                    disabled={!permissions.canEdit}
                                    className="rounded-xl"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Save Actions */}
                {feedback && <p className="text-sm text-muted-foreground">{feedback}</p>}
                <div className="flex items-center gap-3">
                    <Button type="submit" disabled={!permissions.canEdit} className="rounded-full">
                        Save changes
                    </Button>
                    <Button type="button" variant="ghost" disabled={!permissions.canEdit} onClick={() => setFeedback("Reverted changes (stub)")}>
                        Cancel
                    </Button>
                </div>
            </form>

            {/* Danger Zone */}
            <div className="space-y-6 pt-6">
                <div>
                    <h2 className="text-2xl font-light mb-1 text-destructive" style={{ fontFamily: '"Work Sans", sans-serif' }}>Danger zone</h2>
                    <p className="text-sm text-muted-foreground">Archive or permanently delete this class.</p>
                </div>

                <div className="space-y-3">
                    <Button
                        variant="outline"
                        className="w-full justify-start rounded-xl"
                        disabled={!permissions.canEdit || archiveBusy}
                        onClick={onArchiveClass}
                    >
                        {archiveBusy ? "Archiving…" : "Archive class"}
                    </Button>
                    <Button
                        variant="destructive"
                        className="w-full justify-start rounded-xl"
                        disabled={!permissions.canDelete || deleteBusy}
                        onClick={onDeleteClass}
                    >
                        {deleteBusy ? "Deleting…" : "Delete class"}
                    </Button>
                </div>
            </div>
        </div>
    );
}
