"use client";

import { Wifi, WifiOff } from "lucide-react";
import { useSyncStore } from "@/stores/sync-store";

export function Footer() {
  const online = useSyncStore((state) => state.online);
  const queued = useSyncStore((state) => state.tasks.length);

  return (
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
      <span>Langaroo — learn languages by reading.</span>
      <span className="flex items-center gap-1.5" aria-live="polite">
        {online ? (
          <>
            <Wifi className="h-3.5 w-3.5" aria-hidden />
            <span>Online</span>
          </>
        ) : (
          <>
            <WifiOff className="h-3.5 w-3.5" aria-hidden />
            <span>Offline — your data is still available</span>
          </>
        )}
        {queued > 0 && <span>· {queued} queued</span>}
      </span>
    </footer>
  );
}
