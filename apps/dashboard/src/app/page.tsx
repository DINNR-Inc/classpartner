"use client";

import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import DashboardGrid from "@/components/dashboard/DashboardGrid";
import { OnboardingWrapper } from "@/components/onboarding/OnboardingWrapper";

export default function Page() {
  return (
    <OnboardingWrapper>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="h-svh overflow-hidden">
          <DashboardHeader />
          <div className="flex-1 overflow-y-auto">
            <div className="flex flex-col gap-4 p-4 pt-0">
              <DashboardGrid />
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </OnboardingWrapper>
  );
}
