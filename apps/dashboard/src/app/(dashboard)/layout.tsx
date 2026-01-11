"use client";

import { useUser } from "@clerk/nextjs";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { OnboardingWrapper } from "@/components/onboarding/OnboardingWrapper";

/**
 * Dashboard Layout
 *
 * This layout wraps all authenticated dashboard pages.
 * It provides:
 * - Sidebar navigation with user profile
 * - Dashboard header
 * - Onboarding tour wrapper
 *
 * Authentication is enforced at the middleware level.
 * This layout adds client-side user state management for UI features.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useUser();

  // Show loading state while Clerk is initializing
  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Middleware should redirect, but this is a safety check
  if (!isSignedIn) {
    return null;
  }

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
