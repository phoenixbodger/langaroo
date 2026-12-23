"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen } from "lucide-react";
import { ArticlePicker } from "@/components/reader/ArticlePicker";
import { ReaderView } from "@/components/reader/ReaderView";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getLanguage, SAMPLE_ARTICLE_ID } from "@/lib/constants";
import { getArticle } from "@/lib/db/articles";
import { useSettingsStore } from "@/stores/settings-store";
import type { Article } from "@/types";

function ReaderSkeleton() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-16 w-full" />
      <div className="space-y-3 pt-4">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-11/12" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-4/5" />
      </div>
    </div>
  );
}

function ReaderContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const [article, setArticle] = useState<Article | null | undefined>(
    undefined
  );

  useEffect(() => {
    let cancelled = false;
    if (!id) {
      setArticle(undefined);
      return;
    }
    if (id === SAMPLE_ARTICLE_ID) {
      // Synthetic, unsaved article with the language's sample sentence
      const language = getLanguage(activeLanguage);
      setArticle({
        id: SAMPLE_ARTICLE_ID,
        title: `Sample: ${language.name}`,
        language: activeLanguage,
        content: language.sampleText,
        tags: [],
        createdAt: 0,
        updatedAt: 0,
      });
      return;
    }
    setArticle(undefined);
    getArticle(id)
      .then((found) => {
        if (!cancelled) setArticle(found ?? null);
      })
      .catch((error) => {
        console.error("Failed to load article", error);
        if (!cancelled) setArticle(null);
      });
    return () => {
      cancelled = true;
    };
  }, [id, activeLanguage]);

  if (!id) return <ArticlePicker />;
  if (article === undefined) return <ReaderSkeleton />;
  if (article === null) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center p-10 text-center">
        <BookOpen className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden />
        <h1 className="text-xl font-semibold">Article not found</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been deleted, or it was saved in a different browser.
        </p>
        <Button className="mt-4" asChild>
          <Link href="/reader">Choose another article</Link>
        </Button>
      </div>
    );
  }

  return <ReaderView article={article} />;
}

export default function ReaderPage() {
  return (
    <Suspense fallback={<ReaderSkeleton />}>
      <ReaderContent />
    </Suspense>
  );
}
