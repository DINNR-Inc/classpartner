"use client";

import { useUser } from "@clerk/nextjs";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { OnboardingWrapper } from "@/components/onboarding/OnboardingWrapper";
import { AuthLoadingScreen } from "@/components/ui/auth-loading";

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
    return <AuthLoadingScreen />;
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
