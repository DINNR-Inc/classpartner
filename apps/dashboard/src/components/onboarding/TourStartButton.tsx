"use client";

import { useState } from "react";
import { useOnborda } from "onborda";

export default function TourStartButton() {
    const { startOnborda } = useOnborda();
    const [isHovered, setIsHovered] = useState(false);
    const [isPressed, setIsPressed] = useState(false);

    const handleStartTour = () => {
        console.log("[Onboarding] Starting main-onboarding tour");
        if (startOnborda) {
            startOnborda("main-onboarding");
        } else {
            console.error("[Onboarding] startOnborda is not available");
        }
    };

    return (
        <button
            className="group relative flex h-10 min-w-[8rem] items-center justify-center gap-2.5 overflow-hidden rounded-full border border-primary/30 bg-background px-5 transition-all duration-500 ease-out before:absolute before:inset-0 before:translate-x-[-100%] before:bg-gradient-to-r before:from-transparent before:via-primary/5 before:to-transparent before:transition-transform before:duration-700 hover:scale-105 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/20 hover:before:translate-x-[100%] active:scale-95"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => {
                setIsHovered(false);
                setIsPressed(false);
            }}
            onMouseDown={() => setIsPressed(true)}
            onMouseUp={() => setIsPressed(false)}
            onClick={handleStartTour}
        >
            {/* Subtle glow effect */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-r from-primary/0 via-primary/10 to-primary/0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"></div>

            {/* Text */}
            <span className="relative z-10 text-sm font-medium tracking-wide whitespace-nowrap text-foreground transition-all duration-300 group-hover:text-primary">
                Get Started
            </span>

            {/* Animated dot */}
            <span
                className={`relative z-10 h-2.5 w-2.5 rounded-full bg-primary transition-all duration-500 ease-out ${isHovered ? "scale-125 shadow-lg shadow-primary/50" : ""} ${isPressed ? "scale-90" : ""} before:absolute before:inset-0 before:animate-pulse before:rounded-full before:bg-primary/50 before:opacity-0 group-hover:before:opacity-50`}
            >
                {/* Ripple effect */}
                <div
                    className="absolute inset-0 animate-ping rounded-full bg-primary opacity-0 group-hover:opacity-60"
                    style={{ animationDuration: "2s" }}
                ></div>
            </span>

            {/* Hover state border animation */}
            <div className="absolute inset-0 animate-pulse rounded-full border-2 border-primary/0 opacity-0 transition-all duration-500 group-hover:border-primary/30 group-hover:opacity-100"></div>
        </button>
    );
}
