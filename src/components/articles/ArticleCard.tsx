"use client";

import Link from "next/link";
import {
  BookOpen,
  Pencil,
  Sparkles,
  SpellCheck,
  Trash2,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getLanguage } from "@/lib/constants";
import { excerpt, formatRelativeTime } from "@/lib/utils";
import type { Article } from "@/types";

interface ArticleCardProps {
  article: Article;
  onEdit: (article: Article) => void;
  onDelete: (article: Article) => void;
  onGenerateVocabulary: (article: Article) => void;
  /** Opens the grammar page and starts a grammar review of this article */
  onReviewGrammar?: (article: Article) => void;
}

export function ArticleCard({
  article,
  onEdit,
  onDelete,
  onGenerateVocabulary,
  onReviewGrammar,
}: ArticleCardProps) {
  const language = getLanguage(article.language);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base leading-snug">
            <Link
              href={`/reader?id=${article.id}`}
              className="hover:underline"
            >
              {article.title}
            </Link>
          </CardTitle>
          <Badge variant="secondary" className="shrink-0">
            <span aria-hidden className="mr-1">
              {language.flag}
            </span>
            {language.nativeName}
          </Badge>
        </div>
        <CardDescription className="text-xs">
          {language.name} · updated {formatRelativeTime(article.updatedAt)}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 pb-3">
        <p className="text-sm text-muted-foreground">
          {excerpt(article.content)}
        </p>
        {article.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {article.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="gap-1.5">
        <Button size="sm" asChild>
          <Link href={`/reader?id=${article.id}`}>
            <BookOpen className="h-4 w-4" /> Read
          </Link>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onGenerateVocabulary(article)}
          aria-label={`Generate vocabulary from ${article.title}`}
          title="Generate vocabulary"
        >
          <Sparkles className="h-4 w-4" />
        </Button>
        {onReviewGrammar && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onReviewGrammar(article)}
            aria-label={`Review grammar in ${article.title}`}
            title="Review grammar"
          >
            <SpellCheck className="h-4 w-4" />
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onEdit(article)}
          aria-label={`Edit ${article.title}`}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              aria-label={`Delete ${article.title}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this article?</AlertDialogTitle>
              <AlertDialogDescription>
                “{article.title}” will be removed from this device. This
                cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => onDelete(article)}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}
