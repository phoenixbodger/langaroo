"use client";

import Link from "next/link";
import { BookOpen, Plus } from "lucide-react";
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
import { useArticles } from "@/hooks/useArticles";
import { getLanguage } from "@/lib/constants";
import { excerpt, formatRelativeTime } from "@/lib/utils";

/** Shown when the reader has no article selected */
export function ArticlePicker() {
  const { articles, loading } = useArticles();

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

      {loading ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">Nothing to read yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add an article first, then come back to read it here.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/articles?new=1">
              <Plus className="h-4 w-4" /> Add an article
            </Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {articles.map((article) => {
            const language = getLanguage(article.language);
            return (
              <Link
                key={article.id}
                href={`/reader?id=${article.id}`}
                className="group block"
              >
                <Card className="transition-colors group-hover:border-primary/50">
                  <CardHeader className="py-4">
                    <div className="flex items-start justify-between gap-3">
                      <CardTitle className="text-base">
                        {article.title}
                      </CardTitle>
                      <Badge variant="secondary" className="shrink-0">
                        <span aria-hidden className="mr-1">
                          {language.flag}
                        </span>
                        {language.nativeName}
                      </Badge>
                    </div>
                    <CardDescription>
                      {excerpt(article.content, 100)}
                    </CardDescription>
                    <p className="text-xs text-muted-foreground">
                      Updated {formatRelativeTime(article.updatedAt)}
                    </p>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
