"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CHINESE_SCRIPTS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ChineseScript, LanguageCode } from "@/types";

interface ChineseScriptSelectProps {
  language: LanguageCode;
  value: ChineseScript;
  onChange: (script: ChineseScript) => void;
  className?: string;
}

/**
 * Simplified / Traditional display switch for Chinese lessons.
 * Hidden for every other language; writes the shared settings preference
 * (the same one the reader and vocabulary views use).
 */
export function ChineseScriptSelect({
  language,
  value,
  onChange,
  className,
}: ChineseScriptSelectProps) {
  if (language !== "zh") return null;
  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(next as ChineseScript)}
    >
      <SelectTrigger
        className={cn("w-[160px]", className)}
        aria-label="Chinese script"
        title="Chinese script"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CHINESE_SCRIPTS.map((option) => (
          <SelectItem key={option.id} value={option.id}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
