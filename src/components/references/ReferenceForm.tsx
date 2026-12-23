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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/markdown/Markdown";
import { LANGUAGES, REFERENCE_CATEGORIES } from "@/lib/constants";
import { parseTags } from "@/lib/utils";
import type {
  LanguageCode,
  Reference,
  ReferenceCategory,
  ReferenceInput,
} from "@/types";

interface ReferenceFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reference?: Reference | null;
  defaultLanguage: LanguageCode;
  onSubmit: (input: ReferenceInput) => Promise<void> | void;
}

export function ReferenceForm({
  open,
  onOpenChange,
  reference,
  defaultLanguage,
  onSubmit,
}: ReferenceFormProps) {
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<LanguageCode | "all">(
    defaultLanguage
  );
  const [category, setCategory] = useState<ReferenceCategory>("grammar");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(reference?.title ?? "");
    setLanguage(reference?.language ?? defaultLanguage);
    setCategory(reference?.category ?? "grammar");
    setContent(reference?.content ?? "");
    setTags(reference?.tags.join(", ") ?? "");
    setError(null);
    setSaving(false);
  }, [open, reference, defaultLanguage]);

  async function handleSubmit() {
    if (!title.trim()) {
      setError("Give the reference a title.");
      return;
    }
    if (!content.trim()) {
      setError("The reference needs some content.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        language,
        category,
        content,
        tags: parseTags(tags),
      });
      onOpenChange(false);
    } catch (submitError) {
      console.error(submitError);
      setError("Could not save the reference. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {reference ? "Edit reference" : "New reference"}
          </DialogTitle>
          <DialogDescription>
            Markdown notes, grammar cheat sheets, idioms — stored on this
            device.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="ref-title">Title</Label>
            <Input
              id="ref-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Past tense cheat sheet"
              autoFocus
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ref-language">Language</Label>
              <Select
                value={language}
                onValueChange={(value) =>
                  setLanguage(value as LanguageCode | "all")
                }
              >
                <SelectTrigger id="ref-language">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">General (all languages)</SelectItem>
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
              <Label htmlFor="ref-category">Category</Label>
              <Select
                value={category}
                onValueChange={(value) =>
                  setCategory(value as ReferenceCategory)
                }
              >
                <SelectTrigger id="ref-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REFERENCE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="ref-tags">Tags</Label>
            <Input
              id="ref-tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="verbs, tenses"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="ref-content">Content</Label>
            <Tabs defaultValue="write">
              <TabsList>
                <TabsTrigger value="write">Write</TabsTrigger>
                <TabsTrigger value="preview">Preview</TabsTrigger>
              </TabsList>
              <TabsContent value="write">
                <Textarea
                  id="ref-content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={12}
                  className="font-mono text-sm"
                  placeholder="Write your notes in Markdown…"
                />
              </TabsContent>
              <TabsContent value="preview">
                <div className="min-h-[240px] rounded-md border p-4">
                  {content.trim() ? (
                    <Markdown content={content} />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Nothing to preview yet.
                    </p>
                  )}
                </div>
              </TabsContent>
            </Tabs>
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
            {saving ? "Saving…" : reference ? "Save changes" : "Add reference"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
