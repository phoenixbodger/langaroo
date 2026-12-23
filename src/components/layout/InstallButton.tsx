"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePWAStore } from "@/stores/pwa-store";

/**
 * Appears only when the browser signals the app is installable.
 * Uses the beforeinstallprompt event captured in the PWA store.
 */
export function InstallButton() {
  const canInstall = usePWAStore((state) => state.canInstall);
  const promptInstall = usePWAStore((state) => state.promptInstall);

  if (!canInstall) return null;

  return (
    <Button
      variant="outline"
      size="sm"
      className="hidden sm:inline-flex"
      onClick={async () => {
        const outcome = await promptInstall();
        if (outcome === "accepted") {
          toast.success("Langaroo installed");
        }
      }}
    >
      <Download className="h-4 w-4" />
      Install app
    </Button>
  );
}
