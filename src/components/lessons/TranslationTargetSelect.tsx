"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TRANSLATION_TARGETS } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface TranslationTargetSelectProps {
  value: string;
  onChange: (target: string) => void;
  className?: string;
}

/**
 * Target-language picker for translating lesson text. Callers bind it to the
 * shared translation target preference (the same one the reader uses).
 */
export function TranslationTargetSelect({
  value,
  onChange,
  className,
}: TranslationTargetSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className={cn("w-[140px]", className)}
        aria-label="Translation target language"
        title="Translation target language"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {TRANSLATION_TARGETS.map((target) => (
          <SelectItem key={target.code} value={target.code}>
            {target.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
