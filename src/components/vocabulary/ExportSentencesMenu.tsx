"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SENTENCE_EXPORT_FORMATS,
  buildSentenceExport,
  downloadSentenceExport,
  type SentenceExportFormat,
} from "@/lib/export/sentences";
import type { VocabularyList, VocabularySentence } from "@/types";

interface ExportSentencesMenuProps {
  list: VocabularyList;
  sentences: VocabularySentence[];
  /** Hide the button when there is nothing to export */
  disabled?: boolean;
  className?: string;
}

/**
 * Export menu for the AI practice sentences of a vocabulary list: CSV for
 * spreadsheets and flashcard apps, Markdown for reading, or JSON with every
 * field. Files are built on this device and saved by the browser.
 */
export function ExportSentencesMenu({
  list,
  sentences,
  disabled = false,
  className,
}: ExportSentencesMenuProps) {
  function handleExport(format: SentenceExportFormat) {
    const file = buildSentenceExport(sentences, format, {
      listName: list.name,
      language: list.language,
    });
    downloadSentenceExport(file);
    toast.success(
      `Exported ${sentences.length} ${
        sentences.length === 1 ? "sentence" : "sentences"
      }`,
      { description: file.filename }
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled || sentences.length === 0}
          title={
            sentences.length === 0
              ? "Generate sentences first"
              : "Save the sentence list as a file"
          }
          className={className}
        >
          <Download className="h-4 w-4" /> Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Export sentences as</DropdownMenuLabel>
        {SENTENCE_EXPORT_FORMATS.map((option) => (
          <DropdownMenuItem
            key={option.format}
            onClick={() => handleExport(option.format)}
          >
            <span className="flex flex-col">
              <span className="font-medium">
                {option.label} (.{option.extension})
              </span>
              <span className="text-xs text-muted-foreground">
                {option.description}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
