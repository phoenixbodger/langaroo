"use client";

import { useEffect, useState } from "react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LANGUAGES } from "@/lib/constants";
import type {
  LanguageCode,
  VocabularyList,
  VocabularyListInput,
} from "@/types";

interface VocabularyListFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list?: VocabularyList | null;
  defaultLanguage: LanguageCode;
  onSubmit: (input: VocabularyListInput) => Promise<void> | void;
}

export function VocabularyListForm({
  open,
  onOpenChange,
  list,
  defaultLanguage,
  onSubmit,
}: VocabularyListFormProps) {
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<LanguageCode>(defaultLanguage);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(list?.name ?? "");
    setLanguage(list?.language ?? defaultLanguage);
    setDescription(list?.description ?? "");
    setError(null);
    setSaving(false);
  }, [open, list, defaultLanguage]);

  async function handleSubmit() {
    if (!name.trim()) {
      setError("Give the list a name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        language,
        description: description.trim() || undefined,
      });
      onOpenChange(false);
    } catch (submitError) {
      console.error(submitError);
      setError("Could not save the list. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{list ? "Edit list" : "New vocabulary list"}</DialogTitle>
          <DialogDescription>
            Group words by topic, level or source.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="list-name">Name</Label>
            <Input
              id="list-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Restaurant words"
              autoFocus
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="list-language">Language</Label>
            <Select
              value={language}
              onValueChange={(value) => setLanguage(value as LanguageCode)}
            >
              <SelectTrigger id="list-language">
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
          <div className="grid gap-2">
            <Label htmlFor="list-description">Description (optional)</Label>
            <Textarea
              id="list-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              placeholder="What is this list for?"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Saving…" : list ? "Save changes" : "Create list"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
