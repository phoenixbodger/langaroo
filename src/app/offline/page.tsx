import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center p-6 text-center">
      <WifiOff className="mb-4 h-10 w-10 text-muted-foreground" />
      <h1 className="text-2xl font-bold">You&apos;re offline</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This page hasn&apos;t been cached yet. Your articles, vocabulary and
        progress are stored on this device and work offline once visited.
      </p>
      <Button className="mt-6" asChild>
        <Link href="/">Go to the dashboard</Link>
      </Button>
    </div>
  );
}
