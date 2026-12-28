"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChineseScriptSelect } from "@/components/lessons/ChineseScriptSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useArticles } from "@/hooks/useArticles";
import { useChineseScript } from "@/hooks/useChineseScript";
import { useHydrated } from "@/hooks/useHydrated";
import { chatCompletion, isAIConfigured } from "@/lib/ai/client";
import {
  buildComprehensionMessages,
  buildGradingMessages,
  parseGeneratedQuestions,
  parseGradingResults,
} from "@/lib/ai/prompts";
import { getLanguage } from "@/lib/constants";
import { deleteQuiz, listQuizzes, saveQuiz, updateQuiz } from "@/lib/db/lessons";
import { isAnswerCorrect } from "@/lib/lessons/answers";
import { markdownToPlainText } from "@/lib/text";
import { cn, excerpt, formatRelativeTime } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import type { Article, ComprehensionQuiz, QuizQuestion } from "@/types";

export default function ComprehensionPage() {
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const aiSettings = useSettingsStore((state) => state.ai);
  const { articles, loading } = useArticles();

  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<ComprehensionQuiz | null>(null);
  const [articleTitle, setArticleTitle] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grading, setGrading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pastQuizzes, setPastQuizzes] = useState<ComprehensionQuiz[]>([]);

  // Follow the open quiz's language; otherwise the active language
  const {
    script: chineseScript,
    convert,
    setChineseScript,
  } = useChineseScript(quiz?.language ?? activeLanguage);

  const aiReady = isAIConfigured(aiSettings);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    listQuizzes()
      .then((list) => {
        if (!cancelled) setPastQuizzes(list);
      })
      .catch((err) => console.error("Failed to load quizzes", err));
    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  async function refreshPastQuizzes() {
    try {
      setPastQuizzes(await listQuizzes());
    } catch (err) {
      console.error("Failed to refresh quizzes", err);
    }
  }

  const languageArticles = useMemo(() => {
    const forLanguage = articles.filter(
      (article) => article.language === activeLanguage
    );
    return forLanguage.length > 0 ? forLanguage : articles;
  }, [articles, activeLanguage]);

  function answerQuestion(id: string, value: string) {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  }

  async function handleGenerate(article: Article) {
    if (!aiReady) {
      setError("AI is not configured. Open Settings to choose a provider.");
      return;
    }
    setError(null);
    setGeneratingId(article.id);
    try {
      const raw = await chatCompletion({
        settings: aiSettings,
        messages: buildComprehensionMessages(
          article.language,
          article.title,
          markdownToPlainText(article.content),
          5
        ),
      });
      const questions = parseGeneratedQuestions(raw);
      if (questions.length === 0) {
        throw new Error("The model did not return usable questions. Try again.");
      }
      const saved = await saveQuiz({
        articleId: article.id,
        language: article.language,
        questions,
      });
      setQuiz(saved);
      setArticleTitle(article.title);
      setAnswers({});
      setDone(false);
      await refreshPastQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate a quiz.");
    } finally {
      setGeneratingId(null);
    }
  }

  async function handleSubmitQuiz() {
    if (!quiz || grading) return;
    setGrading(true);
    setError(null);
    try {
      const results: QuizQuestion[] = quiz.questions.map((question) => {
        const userAnswer = (answers[question.id] ?? "").trim();
        if (question.type === "multiple-choice") {
          const isCorrect =
            Boolean(userAnswer) &&
            Boolean(question.correctAnswer) &&
            isAnswerCorrect(userAnswer, question.correctAnswer ?? "", convert);
          return { ...question, userAnswer, isCorrect };
        }
        return { ...question, userAnswer };
      });

      // Grade short answers with a single AI call
      const openIndexes = results
        .map((question, index) => ({ question, index }))
        .filter(
          ({ question }) =>
            question.type === "short-answer" && question.userAnswer
        );
      if (openIndexes.length > 0) {
        try {
          const raw = await chatCompletion({
            settings: aiSettings,
            messages: buildGradingMessages(
              quiz.language,
              openIndexes.map(({ question }) => ({
                question: convert(question.question),
                expected: convert(question.correctAnswer ?? ""),
                answer: convert(question.userAnswer ?? ""),
              }))
            ),
          });
          for (const result of parseGradingResults(raw)) {
            const target = openIndexes[result.index];
            if (!target) continue;
            results[target.index] = {
              ...target.question,
              isCorrect: result.correct,
              feedback: result.feedback,
            };
          }
        } catch (gradeError) {
          console.error("AI grading failed, falling back", gradeError);
          for (const { question, index } of openIndexes) {
            results[index] = {
              ...question,
              isCorrect: isAnswerCorrect(
                question.userAnswer ?? "",
                question.correctAnswer ?? "",
                convert
              ),
            };
          }
        }
      }

      for (let i = 0; i < results.length; i++) {
        if (results[i].isCorrect === undefined) {
          results[i] = { ...results[i], isCorrect: false };
        }
      }

      const correctCount = results.filter((q) => q.isCorrect).length;
      const score = Math.round((correctCount / results.length) * 100);
      const updated = await updateQuiz(quiz.id, {
        questions: results,
        completedAt: Date.now(),
        score,
      });
      if (updated) setQuiz(updated);
      setDone(true);
      await refreshPastQuizzes();
      toast.success(`Score: ${score}%`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not grade the quiz.");
    } finally {
      setGrading(false);
    }
  }

  function reset() {
    setQuiz(null);
    setAnswers({});
    setDone(false);
    setError(null);
  }

  function openQuiz(saved: ComprehensionQuiz) {
    setQuiz(saved);
    const article = articles.find((item) => item.id === saved.articleId);
    setArticleTitle(article?.title ?? "Deleted article");
    const prefilled: Record<string, string> = {};
    for (const question of saved.questions) {
      if (question.userAnswer) prefilled[question.id] = question.userAnswer;
    }
    setAnswers(prefilled);
    setDone(Boolean(saved.completedAt));
    setError(null);
  }

  function handleRetake() {
    if (!quiz) return;
    const empty: Record<string, string> = {};
    for (const question of quiz.questions) empty[question.id] = "";
    setAnswers(empty);
    setQuiz({
      ...quiz,
      questions: quiz.questions.map((question) => ({
        ...question,
        userAnswer: undefined,
        isCorrect: undefined,
        feedback: undefined,
      })),
    });
    setDone(false);
  }

  async function handleDeleteQuiz(id: string) {
    await deleteQuiz(id);
    await refreshPastQuizzes();
    toast.success("Quiz deleted");
  }

  if (quiz) {
    const correctCount = quiz.questions.filter((q) => q.isCorrect).length;
    return (
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={reset}>
          <ArrowLeft className="h-4 w-4" /> Choose another article
        </Button>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            Comprehension: {convert(articleTitle)}
          </h1>
          <Badge variant="secondary">
            {getLanguage(quiz.language).name}
          </Badge>
          <ChineseScriptSelect
            language={quiz.language}
            value={chineseScript}
            onChange={setChineseScript}
            className="ml-auto"
          />
        </div>

        {done && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
            <div>
              <p className="text-sm text-muted-foreground">Your score</p>
              <p className="text-3xl font-bold">{quiz.score ?? 0}%</p>
              <p className="text-sm text-muted-foreground">
                {correctCount} of {quiz.questions.length} correct
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={handleRetake}>
              Try again
            </Button>
          </div>
        )}

        <ol className="flex flex-col gap-4">
          {quiz.questions.map((question, index) => (
            <li key={question.id} className="rounded-xl border p-4">
              <p className="mb-2 font-medium" dir="auto">
                {index + 1}. {convert(question.question)}
              </p>
              {question.type === "multiple-choice" && question.options ? (
                <div className="grid gap-2">
                  {question.options.map((option) => {
                    const selected =
                      (answers[question.id] ?? question.userAnswer) === option;
                    const isAnswer =
                      done &&
                      question.correctAnswer !== undefined &&
                      isAnswerCorrect(
                        option,
                        question.correctAnswer,
                        convert
                      );
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={done}
                        onClick={() => answerQuestion(question.id, option)}
                        dir="auto"
                        className={cn(
                          "rounded-md border px-3 py-2 text-left text-sm transition-colors",
                          !done && "hover:bg-accent",
                          selected && !done && "border-primary bg-accent",
                          done &&
                            isAnswer &&
                            "border-emerald-600 bg-emerald-600/10",
                          done &&
                            selected &&
                            !isAnswer &&
                            "border-destructive bg-destructive/10"
                        )}
                      >
                        {convert(option)}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <Textarea
                  value={answers[question.id] ?? question.userAnswer ?? ""}
                  onChange={(event) =>
                    answerQuestion(question.id, event.target.value)
                  }
                  disabled={done}
                  rows={2}
                  dir="auto"
                  placeholder="Your answer…"
                />
              )}
              {done && (
                <div
                  className={cn(
                    "mt-3 rounded-md border p-2.5 text-sm",
                    question.isCorrect
                      ? "border-emerald-600/50 bg-emerald-600/10"
                      : "border-destructive/50 bg-destructive/10"
                  )}
                >
                  <p className="flex items-center gap-1.5 font-medium">
                    {question.isCorrect ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-600" /> Correct
                      </>
                    ) : (
                      <>
                        <X className="h-4 w-4 text-destructive" /> Incorrect
                      </>
                    )}
                  </p>
                  {!question.isCorrect && question.correctAnswer && (
                    <p className="mt-1">
                      Expected:{" "}
                      <span dir="auto">{convert(question.correctAnswer)}</span>
                    </p>
                  )}
                  {question.feedback && (
                    <p className="mt-1 text-muted-foreground">
                      {convert(question.feedback)}
                    </p>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>

        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {!done && (
          <div className="mt-6 flex justify-end">
            <Button
              onClick={() => void handleSubmitQuiz()}
              disabled={grading}
            >
              {grading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Grading…
                </>
              ) : (
                "Submit answers"
              )}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <PageHeader
        icon={ClipboardCheck}
        title="Reading comprehension"
        description={`Pick an article and the AI creates questions about it in ${getLanguage(activeLanguage).name}. Short answers are graded with feedback.`}
        action={
          <ChineseScriptSelect
            language={activeLanguage}
            value={chineseScript}
            onChange={setChineseScript}
          />
        }
      />

      {hydrated && !aiReady && (
        <div className="mb-4 rounded-md border border-dashed p-3 text-sm">
          AI is not configured yet.{" "}
          <Link href="/settings" className="underline">
            Open Settings
          </Link>{" "}
          to add an OpenAI / OpenRouter key or connect a local Ollama or
          llama.cpp server.
        </div>
      )}

      {error && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading articles…</p>
      ) : languageArticles.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">No articles yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Reading comprehension quizzes are based on your articles. Add one
            first.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/articles?new=1">Add an article</Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {languageArticles.map((article) => {
            const language = getLanguage(article.language);
            const busy = generatingId === article.id;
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
                            {language.flag}
                          </span>
                          {language.nativeName}
                        </Badge>
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {article.language === "zh"
                          ? convert(excerpt(article.content, 120))
                          : excerpt(article.content, 120)}
                      </CardDescription>
                    </div>
                    <Button
                      size="sm"
                      disabled={generatingId !== null || !aiReady}
                      onClick={() => void handleGenerate(article)}
                    >
                      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                      {busy ? "Generating…" : "Generate quiz"}
                    </Button>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      {pastQuizzes.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-3 font-medium">Past quizzes</h2>
          <div className="flex flex-col gap-2">
            {pastQuizzes.map((saved) => {
              const quizLanguage = getLanguage(saved.language);
              const article = articles.find(
                (item) => item.id === saved.articleId
              );
              return (
                <div
                  key={saved.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border p-3"
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => openQuiz(saved)}
                  >
                    <p className="truncate font-medium">
                      {saved.language === "zh"
                        ? convert(article?.title ?? "Deleted article")
                        : article?.title ?? "Deleted article"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <span aria-hidden className="mr-1">
                        {quizLanguage.flag}
                      </span>
                      {quizLanguage.name} · {saved.questions.length} questions ·{" "}
                      {saved.completedAt
                        ? `score ${saved.score ?? 0}% · ${formatRelativeTime(
                            saved.completedAt
                          )}`
                        : `created ${formatRelativeTime(saved.createdAt)}`}
                    </p>
                  </button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openQuiz(saved)}
                  >
                    {saved.completedAt ? "Review" : "Continue"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete quiz"
                    className="text-destructive hover:text-destructive"
                    onClick={() => void handleDeleteQuiz(saved.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
