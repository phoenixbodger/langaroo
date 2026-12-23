"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getLanguage } from "@/lib/constants";
import { convertToPhonetics } from "@/lib/phonetics";
import { parseTags } from "@/lib/utils";
import type {
  LanguageCode,
  VocabularyWord,
  VocabularyWordInput,
} from "@/types";

interface WordFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  word?: VocabularyWord | null;
  listId: string;
  language: LanguageCode;
  onSubmit: (input: VocabularyWordInput) => Promise<void> | void;
}

export function WordForm({
  open,
  onOpenChange,
  word,
  listId,
  language,
  onSubmit,
}: WordFormProps) {
  const [term, setTerm] = useState("");
  const [definition, setDefinition] = useState("");
  const [phonetics, setPhonetics] = useState("");
  const [example, setExample] = useState("");
  const [exampleTranslation, setExampleTranslation] = useState("");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);

  const languageDef = getLanguage(language);

  useEffect(() => {
    if (!open) return;
    setTerm(word?.term ?? "");
    setDefinition(word?.definition ?? "");
    setPhonetics(word?.phonetics ?? "");
    setExample(word?.example ?? "");
    setExampleTranslation(word?.exampleTranslation ?? "");
    setNotes(word?.notes ?? "");
    setTags(word?.tags.join(", ") ?? "");
    setError(null);
    setSaving(false);
  }, [open, word]);

  async function suggestPhonetics(target: string): Promise<string> {
    const value = target.trim();
    if (!value) return "";
    const result = await convertToPhonetics(language, value);
    return result.runs
      .filter((run) => run.isWord && run.phonetic)
      .map((run) => run.phonetic)
      .join(" ")
      .trim();
  }

  async function handleSuggest() {
    if (!term.trim()) {
      setError("Enter the word first.");
      return;
    }
    setSuggesting(true);
    try {
      const suggestion = await suggestPhonetics(term);
      if (suggestion) setPhonetics(suggestion);
      else toast.info("No phonetic transcription available for this word.");
    } finally {
      setSuggesting(false);
    }
  }

  async function handleSubmit() {
    if (!term.trim()) {
      setError("Enter the word or phrase.");
      return;
    }
    if (!definition.trim()) {
      setError("Enter a definition or translation.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let finalPhonetics = phonetics.trim();
      if (!finalPhonetics) {
        finalPhonetics = await suggestPhonetics(term);
      }
      await onSubmit({
        listId,
        language,
        term: term.trim(),
        definition: definition.trim(),
        phonetics: finalPhonetics || undefined,
        example: example.trim() || undefined,
        exampleTranslation: exampleTranslation.trim() || undefined,
        notes: notes.trim() || undefined,
        tags: parseTags(tags),
      });
      onOpenChange(false);
    } catch (submitError) {
      console.error(submitError);
      setError("Could not save the word. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{word ? "Edit word" : "Add word"}</DialogTitle>
          <DialogDescription>
            {languageDef.name} · {languageDef.phoneticsLabel} phonetics
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="word-term">Word or phrase</Label>
            <Input
              id="word-term"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="e.g. la llave"
              autoFocus
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="word-definition">Definition / translation</Label>
            <Textarea
              id="word-definition"
              value={definition}
              onChange={(event) => setDefinition(event.target.value)}
              rows={2}
              placeholder="What does it mean?"
            />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="word-phonetics">Phonetics</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleSuggest}
                disabled={suggesting}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {suggesting ? "Working…" : "Auto"}
              </Button>
            </div>
            <Input
              id="word-phonetics"
              value={phonetics}
              onChange={(event) => setPhonetics(event.target.value)}
              placeholder={`Auto-generated (${languageDef.phoneticsLabel})`}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="word-example">Example sentence (optional)</Label>
            <Textarea
              id="word-example"
              value={example}
              onChange={(event) => setExample(event.target.value)}
              rows={2}
              placeholder="A sentence using the word"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="word-example-translation">
              Example translation (optional)
            </Label>
            <Input
              id="word-example-translation"
              value={exampleTranslation}
              onChange={(event) => setExampleTranslation(event.target.value)}
              placeholder="English translation of the sentence"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="word-tags">Tags</Label>
              <Input
                id="word-tags"
                value={tags}
                onChange={(event) => setTags(event.target.value)}
                placeholder="noun, food"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="word-notes">Notes</Label>
              <Input
                id="word-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Mnemonic or usage note"
              />
            </div>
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
            {saving ? "Saving…" : word ? "Save changes" : "Add word"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
