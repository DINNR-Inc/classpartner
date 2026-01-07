"use client";

import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { OnboardingWrapper } from "@/components/onboarding/OnboardingWrapper";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <OnboardingWrapper>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <DashboardHeader />
          <div className="flex flex-1 flex-col gap-4 p-4 pt-3">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </OnboardingWrapper>
  );
}
