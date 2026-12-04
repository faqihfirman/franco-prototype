"use client";

import { Menu } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { BrandLogo } from "@/components/shell/brand-logo";
import { SidebarNav } from "@/components/shell/sidebar-nav";
import type { Role } from "@/components/shell/nav-config";

/** Drawer navigasi untuk lebar di bawah lg. */
export function MobileNav({ role, footer }: { role: Role; footer?: ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger
        render={<Button variant="ghost" size="icon" className="lg:hidden" aria-label="Buka menu" />}
      >
        <Menu aria-hidden />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 max-w-[85vw]">
        <SheetHeader>
          <SheetTitle>
            <BrandLogo />
          </SheetTitle>
          <SheetDescription className="sr-only">Navigasi utama</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-4">
          <div className="min-h-0 flex-1 overflow-y-auto"><SidebarNav role={role} /></div>
          {footer}
        </div>
      </SheetContent>
    </Sheet>
  );
}
