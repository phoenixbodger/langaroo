"use client";

import { useEffect, type ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { registerServiceWorker } from "@/lib/pwa/register-sw";
import { initPWA } from "@/stores/pwa-store";
import { initConnectivity } from "@/stores/sync-store";

export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    registerServiceWorker();
    initPWA();
    initConnectivity();
  }, []);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <TooltipProvider delayDuration={200}>
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </TooltipProvider>
    </ThemeProvider>
  );
}
