"use client";

import React from "react";
import { Onborda, OnbordaProvider } from "onborda";
import { TourCard } from "./TourCard";
import { onboardingTours } from "./tours";

interface OnboardingWrapperProps {
    children: React.ReactNode;
}

export function OnboardingWrapper({ children }: OnboardingWrapperProps) {
    return (
        <OnbordaProvider>
            <Onborda
                steps={onboardingTours}
                showOnborda={true}
                shadowRgb="0, 0, 0"
                shadowOpacity="0.8"
                cardComponent={TourCard}
                cardTransition={{
                    duration: 0.4,
                    type: "spring",
                    stiffness: 300,
                    damping: 25,
                }}
            >
                {children}
            </Onborda>
        </OnbordaProvider>
    );
}

export default OnboardingWrapper;
