"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Brand } from "./Brand";
import { InstallButton } from "./InstallButton";
import { LanguageSelect } from "./LanguageSelect";
import { SidebarNav } from "./SidebarNav";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-4">
      {/* Mobile menu */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0">
          <SheetHeader className="border-b px-4 py-3 text-left">
            <SheetTitle asChild>
              <Brand onNavigate={() => setMobileOpen(false)} />
            </SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto p-3">
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      {/* Brand on mobile, spacer on desktop */}
      <div className="md:hidden">
        <Brand />
      </div>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <LanguageSelect className="w-[130px] sm:w-[150px]" />
        <InstallButton />
        <ThemeToggle />
        <Button
          variant="ghost"
          size="icon"
          asChild
          aria-label="Settings"
        >
          <Link href="/settings">
            <Settings className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </header>
  );
}
