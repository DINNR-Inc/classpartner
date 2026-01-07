"use client";

import React from "react";
import type { CardComponentProps } from "onborda";
import { useOnborda } from "onborda";
import { X } from "lucide-react";

export const TourCard: React.FC<CardComponentProps> = ({
    step,
    currentStep,
    totalSteps,
    nextStep,
    prevStep,
    arrow,
}) => {
    const { closeOnborda } = useOnborda();

    return (
        <div className="relative bg-white dark:bg-zinc-900 rounded-lg shadow-xl border border-zinc-200 dark:border-zinc-700 w-[320px] overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
                <span className="text-sm text-zinc-500 dark:text-zinc-400">
                    {currentStep + 1} of {totalSteps}
                </span>
                <button
                    onClick={() => closeOnborda()}
                    className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
                    aria-label="Close tour"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>

            {/* Content */}
            <div className="px-4 pb-3">
                <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-white mb-2">
                    {step.icon}
                    {step.title}
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {step.content}
                </p>
            </div>

            {/* Footer with navigation */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-100 dark:border-zinc-800">
                {currentStep > 0 ? (
                    <button
                        onClick={() => prevStep()}
                        className="text-sm font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
                    >
                        Back
                    </button>
                ) : (
                    <div />
                )}

                {currentStep + 1 === totalSteps ? (
                    <button
                        onClick={() => closeOnborda()}
                        className="px-4 py-2 text-sm font-medium text-white bg-zinc-900 dark:bg-white dark:text-zinc-900 rounded-md hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-colors"
                    >
                        Finish
                    </button>
                ) : (
                    <button
                        onClick={() => nextStep()}
                        className="px-4 py-2 text-sm font-medium text-white bg-zinc-900 dark:bg-white dark:text-zinc-900 rounded-md hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-colors"
                    >
                        Next
                    </button>
                )}
            </div>

            {/* Arrow indicator */}
            <span className="text-white">{arrow}</span>
        </div>
    );
};

export default TourCard;
