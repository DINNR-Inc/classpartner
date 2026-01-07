"use client";

import React from "react";
import { Mic, FileText, PanelLeft, BookOpen, Sparkles } from "lucide-react";

export const onboardingTours = [
    {
        tour: "main-onboarding",
        steps: [
            // Step 1: Welcome / Get Started
            {
                icon: <Mic className="w-4 h-4" />,
                title: "Welcome to ClassPartner!",
                content: (
                    <>
                        Click the ClassPartner logo in the header anytime to start a new
                        transcription session from anywhere in the app.
                    </>
                ),
                selector: "#onboarding-start-transcription",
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
            // Step 3: The Sidebar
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
            // Step 4: Classes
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
            // Step 5: AI Features (Model Context)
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
