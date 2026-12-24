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
import { LANGUAGES } from "@/lib/constants";
import { parseTags } from "@/lib/utils";
import type { Article, ArticleInput, LanguageCode } from "@/types";

interface ArticleFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  article?: Article | null;
  /** Prefill values when creating a new article (e.g. from an imported file) */
  draft?: Partial<ArticleInput> | null;
  defaultLanguage: LanguageCode;
  onSubmit: (input: ArticleInput) => Promise<void> | void;
}

export function ArticleForm({
  open,
  onOpenChange,
  article,
  draft,
  defaultLanguage,
  onSubmit,
}: ArticleFormProps) {
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<LanguageCode>(defaultLanguage);
  const [content, setContent] = useState("");
  const [translation, setTranslation] = useState("");
  const [tags, setTags] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset the form each time the dialog opens
  useEffect(() => {
    if (!open) return;
    setTitle(article?.title ?? draft?.title ?? "");
    setLanguage(article?.language ?? draft?.language ?? defaultLanguage);
    setContent(article?.content ?? draft?.content ?? "");
    setTranslation(article?.translation ?? draft?.translation ?? "");
    setTags(article?.tags.join(", ") ?? "");
    setSourceUrl(article?.sourceUrl ?? draft?.sourceUrl ?? "");
    setError(null);
    setSaving(false);
  }, [open, article, draft, defaultLanguage]);

  async function handleSubmit() {
    if (!title.trim()) {
      setError("Give the article a title.");
      return;
    }
    if (!content.trim()) {
      setError("The article needs some content.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        language,
        content,
        translation: translation.trim() || undefined,
        tags: parseTags(tags),
        sourceUrl: sourceUrl.trim() || undefined,
      });
      onOpenChange(false);
    } catch (submitError) {
      console.error(submitError);
      setError("Could not save the article. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{article ? "Edit article" : "New article"}</DialogTitle>
          <DialogDescription>
            Plain text or Markdown. The content is stored only on this device.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="article-title">Title</Label>
            <Input
              id="article-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Un día en Madrid"
              autoFocus
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="article-language">Language</Label>
              <Select
                value={language}
                onValueChange={(value) => setLanguage(value as LanguageCode)}
              >
                <SelectTrigger id="article-language">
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
              <Label htmlFor="article-tags">Tags</Label>
              <Input
                id="article-tags"
                value={tags}
                onChange={(event) => setTags(event.target.value)}
                placeholder="news, travel, b1"
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="article-source">Source URL (optional)</Label>
            <Input
              id="article-source"
              type="url"
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
              placeholder="https://…"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="article-content">Content</Label>
            <Tabs defaultValue="write">
              <TabsList>
                <TabsTrigger value="write">Write</TabsTrigger>
                <TabsTrigger value="preview">Preview</TabsTrigger>
              </TabsList>
              <TabsContent value="write">
                <Textarea
                  id="article-content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={12}
                  className="font-mono text-sm"
                  placeholder="Write or paste your article here…"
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

          <div className="grid gap-2">
            <Label htmlFor="article-translation">Translation (optional)</Label>
            <Textarea
              id="article-translation"
              value={translation}
              onChange={(event) => setTranslation(event.target.value)}
              rows={6}
              placeholder="Your own translation — shown in the Reader when translation is on."
            />
            <p className="text-xs text-muted-foreground">
              Used instead of AI translation in the Reader. If it splits into
              the same number of sentences as the article, each sentence is
              shown under its original.
            </p>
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
            {saving ? "Saving…" : article ? "Save changes" : "Add article"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
