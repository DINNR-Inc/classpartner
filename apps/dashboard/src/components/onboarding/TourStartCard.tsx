"use client";

import * as React from "react";
import { MapPin, Mic, Sparkles, ArrowRight } from "lucide-react";
import { useOnborda } from "onborda";

export function TourStartCard() {
    const { startOnborda } = useOnborda();

    const handleStartTour = () => {
        startOnborda("main-onboarding");
    };

    return (
        <div
            onClick={handleStartTour}
            className="group cursor-pointer relative p-6 rounded-2xl bg-gradient-to-br from-card via-card to-card/80 border border-border/50 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02] hover:border-primary/30"
        >
            {/* Decorative gradient overlay */}
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary/5 via-transparent to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            {/* Content */}
            <div className="relative z-10 space-y-4">
                {/* Header */}
                <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 text-primary">
                        <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-foreground">New here?</h3>
                        <p className="text-sm text-muted-foreground">Take a quick tour</p>
                    </div>
                </div>

                {/* Features preview */}
                <div className="space-y-2.5 py-2">
                    <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                        <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center">
                            <Mic className="w-3 h-3 text-primary" />
                        </div>
                        <span>Live transcription</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                        <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center">
                            <Sparkles className="w-3 h-3 text-primary" />
                        </div>
                        <span>AI-powered insights</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                        <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-[10px] font-bold text-primary">✓</span>
                        </div>
                        <span>Class organization</span>
                    </div>
                </div>

                {/* CTA */}
                <div className="flex items-center justify-between pt-2">
                    <span className="text-sm font-medium text-primary">Start the tour</span>
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                        <ArrowRight className="w-4 h-4 text-primary group-hover:translate-x-0.5 transition-transform" />
                    </div>
                </div>
            </div>

            {/* Subtle glow effect */}
            <div className="absolute -inset-0.5 rounded-2xl bg-gradient-to-br from-primary/20 to-transparent opacity-0 group-hover:opacity-50 blur-xl transition-opacity duration-500 -z-10" />
        </div>
    );
}

export default TourStartCard;
