"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { AlertCircle, FileText, LoaderCircle, Pencil, Upload, X } from "lucide-react";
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
  ARTICLE_IMPORT_ACCEPT,
  ARTICLE_IMPORT_FORMAT_LIST,
  ArticleImportError,
  parseArticleFile,
  titleFromFileName,
} from "@/lib/import";
import { cn, createId, excerpt } from "@/lib/utils";
import type { ArticleInput, LanguageCode } from "@/types";

/** Title, language and content collected by the import dialog */
export type ArticleImportValues = Pick<ArticleInput, "title" | "language" | "content">;

interface ImportItem {
  id: string;
  fileName: string;
  status: "parsing" | "ready" | "error";
  title: string;
  language: LanguageCode;
  content: string;
  error?: string;
  truncated?: boolean;
}

interface ArticleImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLanguage: LanguageCode;
  onImport: (items: ArticleImportValues[]) => Promise<void> | void;
  /** Called when the user wants to review a parsed file in the full editor */
  onEditInForm?: (values: ArticleImportValues) => void;
}

export function ArticleImportDialog({
  open,
  onOpenChange,
  defaultLanguage,
  onImport,
  onEditInForm,
}: ArticleImportDialogProps) {
  const [items, setItems] = useState<ImportItem[]>([]);
  const [parsing, setParsing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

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
      title: titleFromFileName(file.name),
      language: defaultLanguage,
      content: "",
    }));
    setItems((prev) => [...prev, ...queued]);

    // Parse one file at a time so only one PDF is in memory at once
    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      const queuedItem = queued[index];
      // Let the browser paint the "Reading…" state before heavy parsing
      await new Promise((resolve) => setTimeout(resolve, 0));
      try {
        const parsed = await parseArticleFile(file);
        updateItem(queuedItem.id, {
          status: "ready",
          title: parsed.title,
          language: parsed.language ?? defaultLanguage,
          content: parsed.content,
          truncated: parsed.truncated,
        });
      } catch (error) {
        console.error("Article import failed", error);
        updateItem(queuedItem.id, {
          status: "error",
          error:
            error instanceof ArticleImportError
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

  async function handleImportClick() {
    if (readyItems.length === 0) return;
    setSaving(true);
    try {
      await onImport(
        readyItems.map((item) => ({
          title: item.title.trim() || titleFromFileName(item.fileName),
          language: item.language,
          content: item.content,
        }))
      );
      toast.success(
        `Imported ${readyItems.length} article${readyItems.length === 1 ? "" : "s"}`
      );
      onOpenChange(false);
    } catch (error) {
      console.error("Article import failed", error);
      toast.error("Could not save the imported articles.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import articles</DialogTitle>
          <DialogDescription>
            Upload {ARTICLE_IMPORT_FORMAT_LIST} files. Text is extracted on this
            device and never sent anywhere.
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
            accept={ARTICLE_IMPORT_ACCEPT}
            className="hidden"
            aria-label="Choose article files"
            onChange={handleInputChange}
          />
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
                    <span className="text-xs text-muted-foreground">Reading…</span>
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
                      <Input
                        value={item.title}
                        onChange={(event) =>
                          updateItem(item.id, { title: event.target.value })
                        }
                        aria-label={`Title for ${item.fileName}`}
                        className="h-8 min-w-[180px] flex-1"
                      />
                      <Select
                        value={item.language}
                        onValueChange={(value) =>
                          updateItem(item.id, { language: value as LanguageCode })
                        }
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
                      {onEditInForm && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label={`Open ${item.fileName} in the editor`}
                          title="Open in editor"
                          onClick={() =>
                            onEditInForm({
                              title: item.title,
                              language: item.language,
                              content: item.content,
                            })
                          }
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Remove ${item.fileName}`}
                        onClick={() => removeItem(item.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {item.fileName} · {item.content.length.toLocaleString()}{" "}
                      characters
                      {item.truncated ? " · shortened to the size limit" : ""}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {excerpt(item.content, 180)}
                    </p>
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
              : readyItems.length === 0
                ? "Import"
                : `Import ${readyItems.length} article${readyItems.length === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
