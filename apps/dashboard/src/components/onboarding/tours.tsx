"use client";

import React from "react";
import { Mic, FileText, PanelLeft, BookOpen, Sparkles, Search } from "lucide-react";

export const onboardingTours = [
    {
        tour: "main-onboarding",
        steps: [
            // Step 1: Hero Section - Start Transcribing
            {
                icon: <Mic className="w-4 h-4" />,
                title: "Welcome to ClassPartner!",
                content: (
                    <>
                        This is your home dashboard. From here, you can start new transcription sessions,
                        view recent activity, and access all your classes. Let&apos;s explore the key features!
                    </>
                ),
                selector: "#onboarding-hero-section",
                side: "bottom" as const,
                showControls: true,
                pointerPadding: 12,
                pointerRadius: 12,
            },
            // Step 2: Manually Add Notes (header notebook icon)
            {
                icon: <FileText className="w-4 h-4" />,
                title: "Add Notes Manually",
                content: (
                    <>
                        Click this icon in the header to manually add transcriptions,
                        lecture notes, or any text content to your classes.
                    </>
                ),
                selector: "#onboarding-add-note",
                side: "bottom-right" as const,
                showControls: true,
                pointerPadding: 8,
                pointerRadius: 8,
            },
            // Step 3: Command Search
            {
                icon: <Search className="w-4 h-4" />,
                title: "Quick Search",
                content: (
                    <>
                        Use ⌘K (or Ctrl+K on Windows) to quickly search through your transcriptions,
                        classes, and navigate to different pages. You can also click here to open the search.
                    </>
                ),
                selector: "#command-search-trigger",
                side: "bottom" as const,
                showControls: true,
                pointerPadding: 8,
                pointerRadius: 12,
            },
            // Step 4: The Sidebar
            {
                icon: <PanelLeft className="w-4 h-4" />,
                title: "The Sidebar",
                content: (
                    <>
                        This is your main navigation hub. Access your home dashboard, view all
                        transcriptions, manage model context, and adjust settings from here.
                    </>
                ),
                selector: "#onboarding-sidebar",
                side: "right" as const,
                showControls: true,
                pointerPadding: 12,
                pointerRadius: 12,
            },
            // Step 5: Classes
            {
                icon: <BookOpen className="w-4 h-4" />,
                title: "Your Classes",
                content: (
                    <>
                        Organize your transcriptions by class. Create classes for each course,
                        pin your favorites for quick access, and keep everything organized.
                    </>
                ),
                selector: "#onboarding-classes",
                side: "right" as const,
                showControls: true,
                pointerPadding: 8,
                pointerRadius: 8,
            },
            // Step 6: AI Features (Model Context)
            {
                icon: <Sparkles className="w-4 h-4" />,
                title: "AI-Powered Features",
                content: (
                    <>
                        ClassPartner uses Gemini AI to provide smart summaries, answer questions
                        about your lectures, and generate actionable insights. Manage your AI context
                        and settings here!
                    </>
                ),
                selector: "#onboarding-model-context",
                side: "right" as const,
                showControls: true,
                pointerPadding: 8,
                pointerRadius: 8,
            },
        ],
    },
];
