"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useHydrated } from "@/hooks/useHydrated";
import { LANGUAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import type { LanguageCode } from "@/types";

/** Language switcher bound to the persisted settings store */
export function LanguageSelect({ className }: { className?: string }) {
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const setActiveLanguage = useSettingsStore(
    (state) => state.setActiveLanguage
  );

  return (
    <Select
      value={hydrated ? activeLanguage : undefined}
      onValueChange={(value) => setActiveLanguage(value as LanguageCode)}
    >
      <SelectTrigger
        className={cn("w-[150px]", className)}
        aria-label="Active language"
      >
        <SelectValue placeholder="Language" />
      </SelectTrigger>
      <SelectContent>
        {LANGUAGES.map((language) => (
          <SelectItem key={language.code} value={language.code}>
            <span aria-hidden className="mr-1">
              {language.flag}
            </span>
            {language.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
