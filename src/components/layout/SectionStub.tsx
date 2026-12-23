import type { LucideIcon } from "lucide-react";
import { PageHeader } from "./PageHeader";

/** Temporary placeholder for sections implemented in later phases */
export function SectionStub({
  title,
  description,
  icon,
  note,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  note: string;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      <PageHeader title={title} description={description} icon={icon} />
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        {note}
      </div>
    </div>
  );
}
