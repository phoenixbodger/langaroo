"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { AlertCircle, FileText, LoaderCircle, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LANGUAGES } from "@/lib/constants";
import {
  VOCABULARY_IMPORT_ACCEPT,
  VOCABULARY_IMPORT_FORMAT_LIST,
  VocabularyImportError,
  listNameFromFileName,
  parseVocabularyFile,
  type ImportedVocabularyWord,
} from "@/lib/import/vocabulary";
import { cn, createId } from "@/lib/utils";
import type { LanguageCode, VocabularyList } from "@/types";

/** A parsed file ready to import: a new list or words added to an existing one */
export interface VocabularyImportValues {
  /** List name used when creating a new list (ignored for existing lists) */
  name: string;
  language: LanguageCode;
  /** Existing list to add the words to, or null to create a new list */
  listId: string | null;
  words: ImportedVocabularyWord[];
}

const NEW_LIST = "__new__";

interface ImportItem {
  id: string;
  fileName: string;
  status: "parsing" | "ready" | "error";
  name: string;
  language: LanguageCode;
  targetListId: string | null;
  words: ImportedVocabularyWord[];
  skipped: number;
  error?: string;
}

interface VocabularyImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLanguage: LanguageCode;
  /** Existing lists the user can add imported words to */
  lists: VocabularyList[];
  /** When set, the words go to this list by default (dialog opened from a list) */
  targetList?: VocabularyList | null;
  onImport: (items: VocabularyImportValues[]) => Promise<void> | void;
}

export function VocabularyImportDialog({
  open,
  onOpenChange,
  defaultLanguage,
  lists,
  targetList = null,
  onImport,
}: VocabularyImportDialogProps) {
  const [items, setItems] = useState<ImportItem[]>([]);
  const [parsing, setParsing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const defaultTargetId = targetList?.id ?? null;
  const defaultTargetLanguage = targetList?.language ?? defaultLanguage;

  // Reset the list each time the dialog opens
  useEffect(() => {
    if (!open) return;
    setItems([]);
    setParsing(false);
    setDragActive(false);
    setSaving(false);
    busyRef.current = false;
  }, [open]);

  function updateItem(id: string, patch: Partial<ImportItem>) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleFiles(fileList: FileList | File[]) {
    if (busyRef.current) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;
    busyRef.current = true;
    setParsing(true);

    const queued = files.map((file) => ({
      id: createId(),
      fileName: file.name,
      status: "parsing" as const,
      name: listNameFromFileName(file.name),
      language: defaultTargetLanguage,
      targetListId: defaultTargetId,
      words: [] as ImportedVocabularyWord[],
      skipped: 0,
    }));
    setItems((prev) => [...prev, ...queued]);

    // Parse one file at a time so only one file is in memory at once
    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      const queuedItem = queued[index];
      // Let the browser paint a queued item's "Reading…" state first
      await new Promise((resolve) => setTimeout(resolve, 0));
      try {
        const parsed = await parseVocabularyFile(file);
        updateItem(queuedItem.id, {
          status: "ready",
          language: targetList
            ? targetList.language
            : parsed.language ?? defaultTargetLanguage,
          words: parsed.words,
          skipped: parsed.skipped,
        });
      } catch (error) {
        console.error("Vocabulary import failed", error);
        updateItem(queuedItem.id, {
          status: "error",
          error:
            error instanceof VocabularyImportError
              ? error.message
              : "Could not read this file.",
        });
      }
    }

    busyRef.current = false;
    setParsing(false);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!busyRef.current) setDragActive(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    if (event.dataTransfer?.files?.length) {
      void handleFiles(event.dataTransfer.files);
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    // Snapshot the selection before clearing the input: `input.files` is a
    // live FileList and resetting the value empties it.
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    if (files.length > 0) void handleFiles(files);
  }

  const readyItems = items.filter((item) => item.status === "ready");
  const totalWords = readyItems.reduce(
    (sum, item) => sum + item.words.length,
    0
  );

  async function handleImportClick() {
    if (readyItems.length === 0) return;
    setSaving(true);
    try {
      await onImport(
        readyItems.map((item) => ({
          name: item.name.trim() || listNameFromFileName(item.fileName),
          language: item.language,
          listId: item.targetListId,
          words: item.words,
        }))
      );
      onOpenChange(false);
    } catch (error) {
      console.error("Vocabulary import failed", error);
      toast.error("Could not save the imported vocabulary.");
    } finally {
      setSaving(false);
    }
  }


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import vocabulary</DialogTitle>
          <DialogDescription>
            Upload {VOCABULARY_IMPORT_FORMAT_LIST} files. Each file becomes a
            vocabulary list, or its words are added to a list you already have.
            Everything happens on this device.
          </DialogDescription>
        </DialogHeader>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center transition-colors",
            dragActive && "border-primary bg-accent/50"
          )}
        >
          <span className="rounded-full bg-secondary p-2 text-secondary-foreground">
            <Upload className="h-5 w-5" aria-hidden />
          </span>
          <p className="text-sm text-muted-foreground">Drag files here, or</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={parsing || saving}
          >
            <FileText className="h-4 w-4" /> Choose files
          </Button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={VOCABULARY_IMPORT_ACCEPT}
            className="hidden"
            aria-label="Choose vocabulary files"
            onChange={handleInputChange}
          />
        </div>

        <div className="grid gap-1 text-xs text-muted-foreground">
          <p>
            CSV/TSV columns:{" "}
            <span className="font-mono">word, definition, phonetics</span> (e.g.{" "}
            <span className="font-mono">购物,shopping,Gòuwù</span>). A header row
            is optional and can add{" "}
            <span className="font-mono">example</span>,{" "}
            <span className="font-mono">example translation</span>,{" "}
            <span className="font-mono">notes</span> and{" "}
            <span className="font-mono">tags</span> columns.
          </p>
          <p>
            TXT/Markdown: one word per line,{" "}
            <span className="font-mono">word - definition</span> or{" "}
            <span className="font-mono">word: definition</span>. JSON: an array
            of{" "}
            <span className="font-mono">
              {`{ "term", "definition", "phonetics" }`}
            </span>{" "}
            objects.
          </p>
        </div>

        {items.length > 0 && (
          <ul className="grid gap-2">
            {items.map((item) => (
              <li key={item.id} className="rounded-md border p-3">
                {item.status === "parsing" && (
                  <div className="flex items-center gap-2 text-sm">
                    <LoaderCircle
                      className="h-4 w-4 animate-spin text-muted-foreground"
                      aria-hidden
                    />
                    <span className="flex-1 truncate font-medium">
                      {item.fileName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Reading…
                    </span>
                  </div>
                )}

                {item.status === "error" && (
                  <div className="flex items-start gap-2 text-sm">
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{item.fileName}</p>
                      <p role="alert" className="mt-1 text-destructive">
                        {item.error}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      aria-label={`Remove ${item.fileName}`}
                      onClick={() => removeItem(item.id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}


                {item.status === "ready" && (
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={item.targetListId ?? NEW_LIST}
                        onValueChange={(value) =>
                          updateItem(item.id, {
                            targetListId: value === NEW_LIST ? null : value,
                          })
                        }
                        disabled={saving}
                      >
                        <SelectTrigger
                          className="h-8 min-w-[160px] flex-1"
                          aria-label={`Save ${item.fileName} to`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NEW_LIST}>New list</SelectItem>
                          {lists.map((list) => (
                            <SelectItem key={list.id} value={list.id}>
                              {list.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        aria-label={`Remove ${item.fileName}`}
                        onClick={() => removeItem(item.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    {item.targetListId === null && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          value={item.name}
                          onChange={(event) =>
                            updateItem(item.id, { name: event.target.value })
                          }
                          aria-label={`List name for ${item.fileName}`}
                          placeholder="List name"
                          className="h-8 min-w-[180px] flex-1"
                        />
                        <Select
                          value={item.language}
                          onValueChange={(value) =>
                            updateItem(item.id, {
                              language: value as LanguageCode,
                            })
                          }
                          disabled={saving}
                        >
                          <SelectTrigger
                            className="h-8 w-[150px]"
                            aria-label={`Language for ${item.fileName}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {LANGUAGES.map((lang) => (
                              <SelectItem key={lang.code} value={lang.code}>
                                <span aria-hidden className="mr-1">
                                  {lang.flag}
                                </span>
                                {lang.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <p className="text-xs text-muted-foreground">
                      {item.words.length}{" "}
                      {item.words.length === 1 ? "word" : "words"} ready
                      {item.skipped > 0 ? ` · ${item.skipped} skipped` : ""}
                      {" · "}
                      {item.fileName}
                    </p>
                    <ul className="grid gap-0.5 text-xs">
                      {item.words.slice(0, 3).map((word, index) => (
                        <li key={index} className="truncate">
                          <span className="font-medium" dir="auto">
                            {word.term}
                          </span>
                          {word.definition && (
                            <span className="text-muted-foreground" dir="auto">
                              {" "}
                              — {word.definition}
                            </span>
                          )}
                          {word.phonetics && (
                            <span className="text-muted-foreground">
                              {" "}
                              · {word.phonetics}
                            </span>
                          )}
                        </li>
                      ))}
                      {item.words.length > 3 && (
                        <li className="text-muted-foreground">
                          +{item.words.length - 3} more
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            onClick={() => void handleImportClick()}
            disabled={saving || parsing || readyItems.length === 0}
          >
            {saving
              ? "Importing…"
              : totalWords === 0
                ? "Import"
                : `Import ${totalWords} ${
                    totalWords === 1 ? "word" : "words"
                  }`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

