"use client";

import * as React from "react";
import { NotebookPen } from "lucide-react";
import { useRouter } from "next/navigation";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { ToggleTheme } from "@/components/ui/toggle-theme";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CommandSearch } from "./CommandSearch";
export default function DashboardHeader() {
  const router = useRouter();

  return (
    <header className="sticky top-0 z-30 bg-background/70 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
      <div className="px-4 py-3 flex items-center gap-3">
        <SidebarTrigger className="hover:bg-secondary" />

        <CommandSearch />

        <div className="ml-auto flex items-center gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  id="onboarding-add-note"
                  variant="ghost"
                  size="icon"
                  className="rounded-full"
                  onClick={() => router.push("/transcriptions/new")}
                >
                  <NotebookPen className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Manual note</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <ToggleTheme />
        </div>
      </div>
    </header>
  );
}
