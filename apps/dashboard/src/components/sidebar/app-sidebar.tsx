"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  House,
  BookOpen,
  Settings,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import Image from "next/image";
import { NavMain, type NavItem } from "@/components/sidebar/nav-main";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NavClasses } from "@/components/sidebar/nav-classes";
import { NavUser } from "@/components/sidebar/nav-user";
import { useTranscriptionLauncher } from "@/lib/transcription/use-launcher";

type NavItemConfig = Omit<NavItem, "isActive" | "items"> & { items?: NavItemConfig[] };

const NAV_MAIN_CONFIG: NavItemConfig[] = [
  { title: "Home", url: "/", icon: House },

  {
    title: "Transcriptions",
    url: "/transcriptions",
    icon: BookOpen,
  },
  { title: "Model Context", url: "/transcriptions/context", icon: Sparkles, id: "onboarding-model-context" },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const router = useRouter();
  const { launch } = useTranscriptionLauncher();
  const navMainItems = React.useMemo(() => annotateNavItems(NAV_MAIN_CONFIG, pathname), [pathname]);

  return (
    <Sidebar id="onboarding-sidebar" collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  id="onboarding-start-transcription" // Kept ID for consistency, though its function changed
                  size="lg"
                  // Removed tooltip="Start Transcription"
                  className="data-[size=lg]:group-data-[collapsible=icon]:justify-center data-[size=lg]:group-data-[collapsible=icon]:!p-0 hover:bg-secondary cursor-pointer"
                // Removed onClick={launch}
                >
                  <div className="flex items-center gap-2">
                    {/* Light mode logo (black) */}
                    <Image
                      src="/logo-light.svg"
                      alt="ClassPartner"
                      width={24}
                      height={24}
                      className="dark:hidden"
                    />
                    {/* Dark mode logo (white) */}
                    <Image
                      src="/logo-dark.svg"
                      alt="ClassPartner"
                      width={24}
                      height={24}
                      className="hidden dark:block"
                    />
                    <span className="font-semibold text-sm text-foreground group-data-[collapsible=icon]:hidden">ClassPartner</span>
                  </div>
                  <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-[--radix-dropdown-menu-trigger-width] min-w-48"
                side="bottom"
                align="start"
                sideOffset={8}
              >
                <DropdownMenuItem
                  onClick={launch}
                  className="gap-3 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Start Transcription</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => router.push("/settings")}
                  className="gap-3 cursor-pointer"
                >
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={navMainItems} />
        <NavClasses />
      </SidebarContent>

      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}

function annotateNavItems(config: NavItemConfig[], pathname: string): NavItem[] {
  return config.map((item) => {
    const children = item.items ? annotateNavItems(item.items, pathname) : undefined;
    // Normalize both pathname and item.url by removing trailing slashes for comparison
    const normalizedPathname = pathname.replace(/\/$/, '') || '/';
    const normalizedItemUrl = item.url ? item.url.replace(/\/$/, '') || '/' : null;
    const isDirectMatch = normalizedItemUrl ? normalizedPathname === normalizedItemUrl : false;
    const hasActiveChild = children?.some((child) => child.isActive) ?? false;

    return {
      ...item,
      items: children,
      isActive: isDirectMatch || hasActiveChild,
    };
  });
}
