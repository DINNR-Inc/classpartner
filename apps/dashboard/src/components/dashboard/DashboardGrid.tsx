"use client";

import HeroSection from "@/components/hero-section";
import ClassesOverviewCard from "./ClassesOverviewCard";
import RecentTranscriptionsCard from "./RecentTranscriptionsCard";

export default function DashboardGrid() {
  return (
    <div className="mt-3 w-full space-y-6">
      {/* Hero Section - Full width at top */}
      <HeroSection />

      {/* Grid for remaining cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4 auto-rows-[minmax(192px,auto)]">
        <ClassesOverviewCard className="lg:col-span-2" />
        <RecentTranscriptionsCard className="lg:col-span-2" />
      </div>
    </div>
  );
}

