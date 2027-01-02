"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Library,
  MessageSquare,
  Plus,
  Puzzle,
  SpellCheck,
} from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useHydrated } from "@/hooks/useHydrated";
import { getLanguage } from "@/lib/constants";
import { countArticles } from "@/lib/db/articles";
import { listLessonProgress } from "@/lib/db/lessons";
import { countReferences } from "@/lib/db/references";
import { countDueWords, countWords } from "@/lib/db/vocabulary";
import { useSettingsStore } from "@/stores/settings-store";

interface DashboardStats {
  articles: number;
  words: number;
  dueWords: number;
  references: number;
  lessonsCompleted: number;
}

export default function HomePage() {
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const language = getLanguage(activeLanguage);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    (async () => {
      try {
        const [articles, words, dueWords, references, progress] =
          await Promise.all([
            countArticles(activeLanguage),
            countWords(activeLanguage),
            countDueWords(activeLanguage),
            countReferences(activeLanguage),
            listLessonProgress(),
          ]);
        if (!cancelled) {
          setStats({
            articles,
            words,
            dueWords,
            references,
            lessonsCompleted: progress.filter((p) => p.completed).length,
          });
        }
      } catch (error) {
        console.error("Failed to load dashboard stats", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, activeLanguage]);

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
      {/* Hero */}
      <section className="mb-8">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome to Langaroo
          </h1>
          <Badge variant="secondary" className="text-sm">
            <span aria-hidden className="mr-1">
              {language.flag}
            </span>
            {language.nativeName}
          </Badge>
        </div>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Read articles with phonetics and text-to-speech, grow your vocabulary
          with spaced repetition, and practice in AI-powered lessons — all in{" "}
          {language.name}.
        </p>
      </section>

      {stats && stats.articles === 0 && (
        <div className="mb-6 rounded-lg border border-dashed p-4 text-sm">
          <p className="font-medium">Quick start</p>
          <ol className="mt-1 list-inside list-decimal text-muted-foreground">
            <li>Add an article in your target language.</li>
            <li>Open it in the Reader to listen and see phonetics.</li>
            <li>Save new words to Vocabulary and review them daily.</li>
          </ol>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {/* 1. Articles */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4" aria-hidden /> Articles
            </CardTitle>
            <CardDescription>
              Add and manage reading material in {language.name}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats ? (
              <Badge variant="outline">
                {stats.articles}{" "}
                {stats.articles === 1 ? "article" : "articles"}
              </Badge>
            ) : (
              <Skeleton className="h-5 w-20" />
            )}
          </CardContent>
          <CardFooter className="gap-2">
            <Button size="sm" asChild>
              <Link href="/articles?new=1">
                <Plus className="h-4 w-4" /> Add article
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/articles">View all</Link>
            </Button>
          </CardFooter>
        </Card>

        {/* 2. Reader */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4" aria-hidden /> Reader
            </CardTitle>
            <CardDescription>
              Listen aloud with word-by-word highlighting and phonetics.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Phonetics: {language.phoneticsLabel}
            </p>
          </CardContent>
          <CardFooter>
            <Button size="sm" asChild>
              <Link href="/reader">
                Open reader <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {/* 3. Vocabulary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bookmark className="h-4 w-4" aria-hidden /> Vocabulary
            </CardTitle>
            <CardDescription>
              Save words and review them with spaced repetition.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats ? (
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{stats.words} words</Badge>
                <Badge variant={stats.dueWords > 0 ? "default" : "outline"}>
                  {stats.dueWords} due
                </Badge>
              </div>
            ) : (
              <Skeleton className="h-5 w-24" />
            )}
          </CardContent>
          <CardFooter className="gap-2">
            <Button size="sm" asChild>
              <Link href="/vocabulary">
                Manage lists <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {/* 4. References */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Library className="h-4 w-4" aria-hidden /> References
            </CardTitle>
            <CardDescription>
              Grammar guides, pronunciation notes and your own cheat sheets.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats ? (
              <Badge variant="outline">{stats.references} references</Badge>
            ) : (
              <Skeleton className="h-5 w-24" />
            )}
          </CardContent>
          <CardFooter>
            <Button size="sm" asChild>
              <Link href="/references">
                Browse references <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {/* 5. Lessons */}
        <Card className="sm:col-span-2 xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-4 w-4" aria-hidden /> Lessons
            </CardTitle>
            <CardDescription>
              Practice grammar exercises, chat with an AI tutor, test reading
              comprehension, and play vocabulary games.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link href="/lessons/grammar">
                <SpellCheck className="h-4 w-4" /> Grammar
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/lessons/chat">
                <MessageSquare className="h-4 w-4" /> AI Chat
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/lessons/comprehension">
                <ClipboardCheck className="h-4 w-4" /> Comprehension
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/lessons/vocabulary">
                <Puzzle className="h-4 w-4" /> Vocabulary
              </Link>
            </Button>
          </CardContent>
          <CardFooter>
            {stats ? (
              <span className="text-sm text-muted-foreground">
                {stats.lessonsCompleted} grammar{" "}
                {stats.lessonsCompleted === 1 ? "lesson" : "lessons"} completed
              </span>
            ) : (
              <Skeleton className="h-5 w-40" />
            )}
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
