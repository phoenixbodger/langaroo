"use client";

import { useEffect, useRef, useState } from "react";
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
import { getLanguage } from "@/lib/constants";
import type {
  LanguageCode,
  VocabularyList,
  VocabularyWordInput,
} from "@/types";

interface AddWordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  language: LanguageCode;
  initialTerm: string;
  initialPhonetic?: string;
  initialDefinition?: string;
  initialExample?: string;
  /** Lists for this language */
  lists: VocabularyList[];
  onSubmit: (input: VocabularyWordInput) => Promise<void>;
  onCreateList: (name: string) => Promise<VocabularyList | undefined>;
}

export function AddWordDialog({
  open,
  onOpenChange,
  language,
  initialTerm,
  initialPhonetic,
  initialDefinition,
  initialExample,
  lists,
  onSubmit,
  onCreateList,
}: AddWordDialogProps) {
  const [term, setTerm] = useState(initialTerm);
  const [phonetics, setPhonetics] = useState(initialPhonetic ?? "");
  const [definition, setDefinition] = useState("");
  const [definitionTouched, setDefinitionTouched] = useState(false);
  const [example, setExample] = useState(initialExample ?? "");
  const [listId, setListId] = useState<string>("");
  const [newListName, setNewListName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const languageDef = getLanguage(language);
  const initialDefinitionRef = useRef(initialDefinition);
  initialDefinitionRef.current = initialDefinition;

  useEffect(() => {
    if (!open) return;
    setTerm(initialTerm);
    setPhonetics(initialPhonetic ?? "");
    setDefinition(initialDefinitionRef.current ?? "");
    setDefinitionTouched(false);
    setExample(initialExample ?? "");
    setListId(lists[0]?.id ?? "");
    setNewListName("");
    setError(null);
    setSaving(false);
  }, [open, initialTerm, initialPhonetic, initialExample, lists]);

  // The word translation can arrive after the dialog opens; fill the
  // definition unless the user has already started editing it.
  useEffect(() => {
    if (!open || definitionTouched || !initialDefinition) return;
    setDefinition(initialDefinition);
  }, [open, initialDefinition, definitionTouched]);

  async function handleSubmit() {
    if (!term.trim()) {
      setError("Enter the word.");
      return;
    }
    if (!definition.trim()) {
      setError("Add a definition or translation.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let targetListId = listId;
      if (lists.length === 0) {
        const name = newListName.trim() || `${languageDef.name} words`;
        const created = await onCreateList(name);
        if (!created) throw new Error("Could not create list");
        targetListId = created.id;
      }
      await onSubmit({
        listId: targetListId,
        language,
        term: term.trim(),
        definition: definition.trim(),
        phonetics: phonetics.trim() || undefined,
        example: example.trim() || undefined,
        tags: [],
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Save to vocabulary</DialogTitle>
          <DialogDescription>
            {languageDef.name} · {languageDef.phoneticsLabel} phonetics
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="save-term">Word</Label>
            <Input
              id="save-term"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="save-definition">Definition / translation</Label>
            <Textarea
              id="save-definition"
              value={definition}
              onChange={(event) => {
                setDefinition(event.target.value);
                setDefinitionTouched(true);
              }}
              rows={2}
              placeholder="What does it mean?"
              autoFocus
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="save-phonetics">Phonetics</Label>
            <Input
              id="save-phonetics"
              value={phonetics}
              onChange={(event) => setPhonetics(event.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="save-example">Context sentence</Label>
            <Textarea
              id="save-example"
              value={example}
              onChange={(event) => setExample(event.target.value)}
              rows={2}
            />
          </div>

          {lists.length > 0 ? (
            <div className="grid gap-2">
              <Label htmlFor="save-list">List</Label>
              <Select value={listId} onValueChange={setListId}>
                <SelectTrigger id="save-list">
                  <SelectValue placeholder="Choose a list" />
                </SelectTrigger>
                <SelectContent>
                  {lists.map((list) => (
                    <SelectItem key={list.id} value={list.id}>
                      {list.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="grid gap-2">
              <Label htmlFor="save-new-list">Create a list</Label>
              <Input
                id="save-new-list"
                value={newListName}
                onChange={(event) => setNewListName(event.target.value)}
                placeholder={`${languageDef.name} words`}
              />
              <p className="text-xs text-muted-foreground">
                You don&apos;t have a {languageDef.name} list yet, so one will
                be created automatically.
              </p>
            </div>
          )}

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
            {saving ? "Saving…" : "Save word"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
