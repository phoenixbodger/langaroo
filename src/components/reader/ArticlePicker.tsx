"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Plus, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { GenerateVocabularyDialog } from "@/components/vocabulary/GenerateVocabularyDialog";
import { useArticles } from "@/hooks/useArticles";
import { useHydrated } from "@/hooks/useHydrated";
import { getLanguage, SAMPLE_ARTICLE_ID } from "@/lib/constants";
import { excerpt, formatRelativeTime } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import type { Article } from "@/types";

/** Shown when the reader has no article selected */
export function ArticlePicker() {
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const activeLanguageDef = getLanguage(activeLanguage);
  const { articles, loading } = useArticles();
  const [vocabArticle, setVocabArticle] = useState<Article | null>(null);

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <PageHeader
        icon={BookOpen}
        title="Reader"
        description="Choose an article to read with phonetics and spoken word-by-word highlighting."
        action={
          <Button asChild>
            <Link href="/articles?new=1">
              <Plus className="h-4 w-4" /> New article
            </Link>
          </Button>
        }
      />

      {loading || !hydrated ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">Nothing to read yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add an article first, then come back to read it here — or try a
            sample sentence in {activeLanguageDef.name}.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/articles?new=1">
                <Plus className="h-4 w-4" /> Add an article
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/reader?id=${SAMPLE_ARTICLE_ID}`}>
                Try a sample: {activeLanguageDef.nativeName}
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {articles.map((article) => {
            const language = getLanguage(article.language);
            return (
              <Card
                key={article.id}
                className="transition-colors hover:border-primary/50"
              >
                <CardHeader className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/reader?id=${article.id}`}
                      className="group min-w-0 flex-1"
                    >
                      <CardTitle className="text-base group-hover:underline">
                        {article.title}
                      </CardTitle>
                      <CardDescription className="mt-1.5">
                        {excerpt(article.content, 100)}
                      </CardDescription>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Updated {formatRelativeTime(article.updatedAt)}
                      </p>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="secondary" className="shrink-0">
                        <span aria-hidden className="mr-1">
                          {language.flag}
                        </span>
                        {language.nativeName}
                      </Badge>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setVocabArticle(article)}
                        aria-label={`Generate vocabulary from ${article.title}`}
                        title="Generate vocabulary"
                      >
                        <Sparkles className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      <GenerateVocabularyDialog
        open={vocabArticle !== null}
        onOpenChange={(open) => {
          if (!open) setVocabArticle(null);
        }}
        article={vocabArticle}
      />
    </div>
  );
}
