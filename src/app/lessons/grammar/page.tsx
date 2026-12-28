"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Sparkles,
  SpellCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChineseScriptSelect } from "@/components/lessons/ChineseScriptSelect";
import {
  ExercisePlayer,
  type ExerciseGradeResult,
} from "@/components/lessons/ExercisePlayer";
import { Markdown } from "@/components/markdown/Markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { useArticles } from "@/hooks/useArticles";
import { useChineseScript } from "@/hooks/useChineseScript";
import { useHydrated } from "@/hooks/useHydrated";
import { chatCompletion, isAIConfigured } from "@/lib/ai/client";
import {
  buildArticleGrammarMessages,
  buildExerciseGradingMessages,
  buildExerciseMessages,
  parseGeneratedExercises,
  parseGeneratedGrammarReview,
} from "@/lib/ai/exercises";
import { parseGradingResults } from "@/lib/ai/prompts";
import {
  DEFAULT_TRANSLATION_TARGET,
  getLanguage,
  TRANSLATION_TARGETS,
} from "@/lib/constants";
import {
  deleteGrammarReview,
  listGrammarReviews,
  listLessonProgress,
  saveGrammarReview,
  saveLessonProgress,
} from "@/lib/db/lessons";
import { getLessonsForLanguage } from "@/lib/lessons/grammar-lessons";
import { markdownToPlainText } from "@/lib/text";
import { excerpt, formatRelativeTime } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import type {
  Article,
  GrammarLesson,
  GrammarReview,
  LanguageCode,
  LessonExercise,
  LessonProgress,
} from "@/types";

/** How many exercises the AI writes for an article grammar review */
const ARTICLE_EXERCISE_COUNT = 6;

export default function GrammarLessonsPage() {
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const aiSettings = useSettingsStore((state) => state.ai);
  const translationTarget = useSettingsStore(
    (state) => state.translationTarget ?? DEFAULT_TRANSLATION_TARGET
  );
  const language = getLanguage(activeLanguage);
  const { articles, loading: articlesLoading } = useArticles();

  const [tab, setTab] = useState("lessons");
  const [progressMap, setProgressMap] = useState<
    Record<string, LessonProgress>
  >({});
  const [selected, setSelected] = useState<GrammarLesson | null>(null);
  const [review, setReview] = useState<GrammarReview | null>(null);
  const [reviews, setReviews] = useState<GrammarReview[]>([]);

  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("beginner");
  const [generating, setGenerating] = useState(false);
  const [generatingArticleId, setGeneratingArticleId] = useState<
    string | null
  >(null);
  const [aiExercises, setAiExercises] = useState<LessonExercise[] | null>(
    null
  );
  const [aiTopic, setAiTopic] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Simplified/Traditional Chinese (no-op for other languages). An open
  // review follows the article's language, like the comprehension quizzes.
  const {
    script: chineseScript,
    convert,
    setChineseScript,
  } = useChineseScript(review?.language ?? activeLanguage);

  const lessons = useMemo(
    () => getLessonsForLanguage(activeLanguage),
    [activeLanguage]
  );

  const languageArticles = useMemo(() => {
    const forLanguage = articles.filter(
      (article) => article.language === activeLanguage
    );
    return forLanguage.length > 0 ? forLanguage : articles;
  }, [articles, activeLanguage]);

  const explanationLabel = useMemo(
    () =>
      TRANSLATION_TARGETS.find((target) => target.code === translationTarget)
        ?.label ?? "English",
    [translationTarget]
  );

  const aiReady = isAIConfigured(aiSettings);

  const selectedContent = useMemo(
    () => (selected ? convert(selected.content) : ""),
    [convert, selected]
  );

  useEffect(() => {
    if (!hydrated) return;
    listLessonProgress()
      .then((list) => {
        const map: Record<string, LessonProgress> = {};
        for (const item of list) map[item.lessonId] = item;
        setProgressMap(map);
      })
      .catch((err) => console.error("Failed to load progress", err));
    listGrammarReviews()
      .then(setReviews)
      .catch((err) => console.error("Failed to load grammar reviews", err));
  }, [hydrated]);

  // Reset views when the active language changes
  useEffect(() => {
    setSelected(null);
    setAiExercises(null);
    setReview(null);
    setError(null);
  }, [activeLanguage]);

  async function handleLessonComplete(lesson: GrammarLesson, score: number) {
    const saved = await saveLessonProgress(lesson.id, score);
    setProgressMap((prev) => ({ ...prev, [lesson.id]: saved }));
    toast.success(
      score >= 60
        ? `Lesson complete — ${score}%`
        : `Score: ${score}% — try again to improve`
    );
  }

  async function handleReviewArticle(article: Article) {
    if (!isAIConfigured(aiSettings)) {
      setError("AI is not configured. Open Settings to choose a provider.");
      return;
    }
    setError(null);
    setGeneratingArticleId(article.id);
    try {
      const raw = await chatCompletion({
        settings: aiSettings,
        messages: buildArticleGrammarMessages(
          article.language,
          article.title,
          markdownToPlainText(article.content),
          ARTICLE_EXERCISE_COUNT,
          explanationLabel
        ),
      });
      const parsed = parseGeneratedGrammarReview(raw);
      if (!parsed) {
        throw new Error(
          "The model did not return a usable grammar review. Try again."
        );
      }
      const saved = await saveGrammarReview({
        articleId: article.id,
        language: article.language,
        summary: parsed.summary,
        content: parsed.content,
        exercises: parsed.exercises,
      });
      setReview(saved);
      setReviews(await listGrammarReviews());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to review the grammar of this article."
      );
    } finally {
      setGeneratingArticleId(null);
    }
  }

  async function handleReviewComplete(saved: GrammarReview, score: number) {
    const progress = await saveLessonProgress(saved.id, score);
    setProgressMap((prev) => ({ ...prev, [saved.id]: progress }));
    toast.success(
      score >= 60
        ? `Grammar review complete — ${score}%`
        : `Score: ${score}% — try again to improve`
    );
  }

  async function handleDeleteReview(id: string) {
    await deleteGrammarReview(id);
    setReviews(await listGrammarReviews());
    if (review?.id === id) setReview(null);
    toast.success("Review deleted");
  }

  // /lessons/grammar?article=<id> (from an article card) opens the article
  // tab and starts a grammar review for that article.
  function handleArticleRequest(article: Article) {
    setTab("article");
    void handleReviewArticle(article);
  }

  async function handleGenerate() {
    if (!topic.trim()) return;
    if (!isAIConfigured(aiSettings)) {
      setError("AI is not configured. Open Settings to choose a provider.");
      return;
    }
    setGenerating(true);
    setError(null);
    setAiExercises(null);
    try {
      const raw = await chatCompletion({
        settings: aiSettings,
        messages: buildExerciseMessages(activeLanguage, topic.trim(), level, 4),
      });
      const parsed = parseGeneratedExercises(raw);
      if (parsed.length === 0) {
        throw new Error(
          "The model did not return usable exercises. Try again or rephrase the topic."
        );
      }
      setAiExercises(parsed);
      setAiTopic(topic.trim());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate exercises."
      );
    } finally {
      setGenerating(false);
    }
  }

  /**
   * Grade a free-text exercise answer with the AI after the local exact match
   * failed: accepts valid alternatives and explains the learner's own mistake.
   * Returns null when AI grading is unavailable so the player falls back to
   * the local grading.
   */
  async function gradeExerciseAnswer(
    languageCode: LanguageCode,
    exercise: LessonExercise,
    given: string
  ): Promise<ExerciseGradeResult | null> {
    try {
      const raw = await chatCompletion({
        settings: aiSettings,
        messages: buildExerciseGradingMessages(
          languageCode,
          [
            {
              prompt: convert(exercise.prompt),
              expected: convert(exercise.answer),
              explanation: exercise.explanation
                ? convert(exercise.explanation)
                : undefined,
              answer: convert(given),
            },
          ],
          explanationLabel
        ),
      });
      const result = parseGradingResults(raw).find((item) => item.index === 0);
      if (!result) return null;
      return { correct: result.correct, feedback: result.feedback || undefined };
    } catch (err) {
      console.error("AI grading failed, using local grading", err);
      return null;
    }
  }

  if (selected) {
    return (
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-3 -ml-2"
          onClick={() => setSelected(null)}
        >
          <ArrowLeft className="h-4 w-4" /> All lessons
        </Button>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            {convert(selected.title)}
          </h1>
          <Badge variant="outline">{selected.level}</Badge>
          <ChineseScriptSelect
            language={activeLanguage}
            value={chineseScript}
            onChange={setChineseScript}
            className="ml-auto"
          />
        </div>
        <article className="mb-6 rounded-xl border p-4 sm:p-6">
          <Markdown content={selectedContent} />
        </article>
        <ExercisePlayer
          key={selected.id}
          exercises={selected.exercises}
          convert={convert}
          onComplete={(score) => {
            void handleLessonComplete(selected, score);
          }}
          onExit={() => setSelected(null)}
        />
      </div>
    );
  }

  if (aiExercises) {
    return (
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-3 -ml-2"
          onClick={() => setAiExercises(null)}
        >
          <ArrowLeft className="h-4 w-4" /> Back to practice
        </Button>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            AI practice: {aiTopic}
          </h1>
          <Badge variant="secondary">{language.name}</Badge>
          <ChineseScriptSelect
            language={activeLanguage}
            value={chineseScript}
            onChange={setChineseScript}
            className="ml-auto"
          />
        </div>
        <ExercisePlayer
          key={`${aiTopic}-${aiExercises.length}`}
          exercises={aiExercises}
          convert={convert}
          gradeAnswer={
            aiReady
              ? (exercise, given) =>
                  gradeExerciseAnswer(activeLanguage, exercise, given)
              : undefined
          }
          onComplete={(score) => {
            toast.success(`Practice complete — ${score}%`);
          }}
          onExit={() => setAiExercises(null)}
        />
      </div>
    );
  }

  if (review) {
    const reviewedArticle = articles.find(
      (article) => article.id === review.articleId
    );
    const articleTitle = reviewedArticle?.title ?? "Deleted article";
    const reviewLanguage = getLanguage(review.language);
    const progress = progressMap[review.id];
    return (
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-3 -ml-2"
          onClick={() => setReview(null)}
        >
          <ArrowLeft className="h-4 w-4" /> Back to grammar practice
        </Button>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            Grammar review: {convert(articleTitle)}
          </h1>
          <Badge variant="secondary">
            <span aria-hidden className="mr-1">
              {reviewLanguage.flag}
            </span>
            {reviewLanguage.nativeName}
          </Badge>
          {progress?.completed && (
            <Badge>Completed · {progress.score}%</Badge>
          )}
          <ChineseScriptSelect
            language={review.language}
            value={chineseScript}
            onChange={setChineseScript}
            className="ml-auto"
          />
        </div>
        {review.summary && (
          <p className="mb-4 text-sm text-muted-foreground">
            {convert(review.summary)}
          </p>
        )}
        {review.content && (
          <article className="mb-6 rounded-xl border p-4 sm:p-6">
            <Markdown content={convert(review.content)} />
          </article>
        )}
        {review.exercises.length > 0 ? (
          <ExercisePlayer
            key={review.id}
            exercises={review.exercises}
            convert={convert}
            gradeAnswer={
              aiReady
                ? (exercise, given) =>
                    gradeExerciseAnswer(review.language, exercise, given)
                : undefined
            }
            onComplete={(score) => {
              void handleReviewComplete(review, score);
            }}
            onExit={() => setReview(null)}
          />
        ) : (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            This review has no exercises. Read the explanation above, or
            generate a new review for this article from the article list.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <Suspense fallback={null}>
        <ArticleRequest
          articles={articles}
          articlesLoading={articlesLoading}
          hydrated={hydrated}
          onRequest={handleArticleRequest}
        />
      </Suspense>
      <PageHeader
        icon={SpellCheck}
        title="Grammar lessons"
        description={`Explanations and interactive exercises for ${language.name}.`}
        action={
          <ChineseScriptSelect
            language={activeLanguage}
            value={chineseScript}
            onChange={setChineseScript}
          />
        }
      />

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value);
          setError(null);
        }}
      >
        <TabsList className="mb-4">
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="practice">AI practice</TabsTrigger>
          <TabsTrigger value="article">From article</TabsTrigger>
        </TabsList>

        <TabsContent value="lessons">
          {lessons.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
              No built-in lessons for {language.name} yet — use the AI
              practice tab to generate exercises on any topic.
            </div>
          ) : (
            <div className="grid gap-4">
              {lessons.map((lesson) => {
                const progress = progressMap[lesson.id];
                return (
                  <Card key={lesson.id}>
                    <CardHeader className="gap-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <CardTitle className="flex items-center gap-2 text-base">
                            {convert(lesson.title)}
                            <Badge variant="outline">{lesson.level}</Badge>
                            {progress?.completed && (
                              <Badge>Completed · {progress.score}%</Badge>
                            )}
                          </CardTitle>
                          <CardDescription className="mt-1">
                            {convert(lesson.summary)}
                          </CardDescription>
                        </div>
                        <Button size="sm" onClick={() => setSelected(lesson)}>
                          {progress ? "Review" : "Start"}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {lesson.exercises.length} exercises
                        {progress
                          ? ` · attempted ${progress.attempts}×`
                          : ""}
                      </p>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="practice">
          <div className="rounded-xl border p-4 sm:p-6">
            <p className="mb-4 text-sm text-muted-foreground">
              Describe a topic (for example “ser vs estar” or “past tense
              regular verbs”) and the AI generates a short exercise set in{" "}
              {language.name}.
            </p>
            {!aiReady && hydrated && (
              <div className="mb-4 rounded-md border border-dashed p-3 text-sm">
                AI is not configured yet.{" "}
                <Link href="/settings" className="underline">
                  Open Settings
                </Link>{" "}
                to add an OpenAI / OpenRouter key or point to a local Ollama or
                llama.cpp server.
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-[1fr_170px_auto] sm:items-end">
              <div className="grid gap-2">
                <Label htmlFor="practice-topic">Topic</Label>
                <Input
                  id="practice-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="e.g. prepositions of place"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void handleGenerate();
                  }}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="practice-level">Level</Label>
                <Select value={level} onValueChange={setLevel}>
                  <SelectTrigger id="practice-level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">Beginner</SelectItem>
                    <SelectItem value="intermediate">Intermediate</SelectItem>
                    <SelectItem value="advanced">Advanced</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={() => void handleGenerate()}
                disabled={generating || !topic.trim() || !aiReady}
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Generate
              </Button>
            </div>
            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="article">
          <p className="mb-4 text-sm text-muted-foreground">
            Pick an article and the AI reviews the grammar used in it — a short
            explanation with examples from the text, followed by practice
            exercises. Reviews are saved so you can reopen them.
          </p>
          {!aiReady && hydrated && (
            <div className="mb-4 rounded-md border border-dashed p-3 text-sm">
              AI is not configured yet.{" "}
              <Link href="/settings" className="underline">
                Open Settings
              </Link>{" "}
              to add an OpenAI / OpenRouter key or point to a local Ollama or
              llama.cpp server.
            </div>
          )}
          {error && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {error}
            </p>
          )}

          {articlesLoading ? (
            <p className="text-sm text-muted-foreground">Loading articles…</p>
          ) : languageArticles.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <p className="font-medium">No articles yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Grammar reviews are based on your articles. Add one first.
              </p>
              <Button className="mt-4" asChild>
                <Link href="/articles?new=1">Add an article</Link>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {languageArticles.map((article) => {
                const articleLanguage = getLanguage(article.language);
                const busy = generatingArticleId === article.id;
                const preview = excerpt(article.content, 120);
                return (
                  <Card key={article.id}>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle className="flex items-center gap-2 text-base">
                            {article.language === "zh"
                              ? convert(article.title)
                              : article.title}
                            <Badge variant="secondary" className="shrink-0">
                              <span aria-hidden className="mr-1">
                                {articleLanguage.flag}
                              </span>
                              {articleLanguage.nativeName}
                            </Badge>
                          </CardTitle>
                          <CardDescription className="mt-1">
                            {article.language === "zh"
                              ? convert(preview)
                              : preview}
                          </CardDescription>
                        </div>
                        <Button
                          size="sm"
                          disabled={generatingArticleId !== null || !aiReady}
                          onClick={() => void handleReviewArticle(article)}
                        >
                          {busy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                          {busy ? "Reviewing…" : "Review grammar"}
                        </Button>
                      </div>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          )}

          {reviews.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-3 font-medium">Past reviews</h2>
              <div className="flex flex-col gap-2">
                {reviews.map((saved) => {
                  const savedLanguage = getLanguage(saved.language);
                  const article = articles.find(
                    (item) => item.id === saved.articleId
                  );
                  const progress = progressMap[saved.id];
                  const savedTitle =
                    saved.language === "zh"
                      ? convert(article?.title ?? "Deleted article")
                      : article?.title ?? "Deleted article";
                  return (
                    <div
                      key={saved.id}
                      className="flex flex-wrap items-center gap-3 rounded-lg border p-3"
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => setReview(saved)}
                      >
                        <p className="truncate font-medium">{savedTitle}</p>
                        <p className="text-xs text-muted-foreground">
                          <span aria-hidden className="mr-1">
                            {savedLanguage.flag}
                          </span>
                          {savedLanguage.name} · {saved.exercises.length}{" "}
                          exercises ·{" "}
                          {progress
                            ? `score ${progress.score}% · ${formatRelativeTime(
                                progress.lastAttemptAt
                              )}`
                            : `created ${formatRelativeTime(saved.createdAt)}`}
                        </p>
                      </button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setReview(saved)}
                      >
                        {progress ? "Review" : "Open"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete review"
                        className="text-destructive hover:text-destructive"
                        onClick={() => void handleDeleteReview(saved.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface ArticleRequestProps {
  articles: Article[];
  articlesLoading: boolean;
  hydrated: boolean;
  onRequest: (article: Article) => void;
}

/**
 * Handles the /lessons/grammar?article=<id> deep link (from an article card):
 * switches to the article tab and starts a grammar review, then clears the
 * query param. Isolated in its own Suspense boundary so the rest of the page
 * still prerenders statically.
 */
function ArticleRequest({
  articles,
  articlesLoading,
  hydrated,
  onRequest,
}: ArticleRequestProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedArticleId = searchParams.get("article");
  const onRequestRef = useRef(onRequest);
  onRequestRef.current = onRequest;

  useEffect(() => {
    if (!hydrated || articlesLoading || !requestedArticleId) return;
    const article = articles.find((item) => item.id === requestedArticleId);
    if (!article) return;
    router.replace("/lessons/grammar", { scroll: false });
    onRequestRef.current(article);
  }, [hydrated, articlesLoading, requestedArticleId, articles, router]);

  return null;
}
