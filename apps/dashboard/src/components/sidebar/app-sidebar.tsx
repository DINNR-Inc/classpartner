"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { House, BookOpen, Settings2, Sparkles } from "lucide-react";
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
import { NavClasses } from "@/components/sidebar/nav-classes";

type NavItemConfig = Omit<NavItem, "isActive" | "items"> & { items?: NavItemConfig[] };

const NAV_MAIN_CONFIG: NavItemConfig[] = [
  { title: "Home", url: "/", icon: House },

  {
    title: "Transcriptions",
    icon: BookOpen,
    items: [
      { title: "Recents", url: "/transcriptions" },
      { title: "New capture", url: "/transcriptions/new" },
    ],
  },
  { title: "Model Context", url: "/transcriptions/context", icon: Sparkles, id: "onboarding-model-context" },
  { title: "General Settings", url: "/settings", icon: Settings2 },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const navMainItems = React.useMemo(() => annotateNavItems(NAV_MAIN_CONFIG, pathname), [pathname]);

  return (
    <Sidebar id="onboarding-sidebar" collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip="ClassPartner" className="data-[size=lg]:group-data-[collapsible=icon]:justify-center data-[size=lg]:group-data-[collapsible=icon]:!p-0 hover:bg-transparent hover:text-foreground active:bg-transparent focus:bg-transparent data-[active=true]:bg-transparent cursor-default pointer-events-none">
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
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={navMainItems} />
        <NavClasses />
      </SidebarContent>

      <SidebarFooter>
      </SidebarFooter>
    </Sidebar>
  );
}

function annotateNavItems(config: NavItemConfig[], pathname: string): NavItem[] {
  return config.map((item) => {
    const children = item.items ? annotateNavItems(item.items, pathname) : undefined;
    const isDirectMatch = item.url ? pathname === item.url : false;
    const hasActiveChild = children?.some((child) => child.isActive) ?? false;

    return {
      ...item,
      items: children,
      isActive: isDirectMatch || hasActiveChild,
    };
  });
}
