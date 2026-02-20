"use client";

import { useEffect } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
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
 * Authentication is enforced here (middleware disabled for Electron compatibility).
 * Unauthenticated users are redirected to /sign-in.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();

  // Redirect to sign-in if not authenticated
  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.replace("/sign-in");
    }
  }, [isLoaded, isSignedIn, router]);

  // Show loading state while Clerk is initializing
  if (!isLoaded) {
    return <AuthLoadingScreen />;
  }

  // Show loading while redirecting
  if (!isSignedIn) {
    return <AuthLoadingScreen />;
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
