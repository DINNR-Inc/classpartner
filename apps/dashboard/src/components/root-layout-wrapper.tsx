"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { AuthLoadingScreen } from "@/components/ui/auth-loading";

export function RootLayoutWrapper({ children }: { children: React.ReactNode }) {
  const { isLoaded } = useAuth();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Show loading screen until component is mounted and Clerk is loaded
  if (!isMounted || !isLoaded) {
    return <AuthLoadingScreen />;
  }

  return <>{children}</>;
}
