"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardCheck,
  Languages,
  Loader2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChineseScriptSelect } from "@/components/lessons/ChineseScriptSelect";
import { ComprehensionQuestionCard } from "@/components/lessons/ComprehensionQuestionCard";
import { TranslationTargetSelect } from "@/components/lessons/TranslationTargetSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useArticles } from "@/hooks/useArticles";
import { useChineseScript } from "@/hooks/useChineseScript";
import { useHydrated } from "@/hooks/useHydrated";
import { useSentenceTranslation } from "@/hooks/useSentenceTranslation";
import { chatCompletion, isAIConfigured } from "@/lib/ai/client";
import {
  buildComprehensionMessages,
  buildGradingMessages,
  parseGeneratedQuestions,
  parseGradingResults,
} from "@/lib/ai/prompts";
import { DEFAULT_TRANSLATION_TARGET, getLanguage } from "@/lib/constants";
import { deleteQuiz, listQuizzes, saveQuiz, updateQuiz } from "@/lib/db/lessons";
import { isAnswerCorrect } from "@/lib/lessons/answers";
import { collectQuizLines } from "@/lib/lessons/quiz-lines";
import { markdownToPlainText } from "@/lib/text";
import { excerpt, formatRelativeTime } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import type { Article, ComprehensionQuiz, QuizQuestion } from "@/types";

export default function ComprehensionPage() {
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const aiSettings = useSettingsStore((state) => state.ai);
  const translationTarget = useSettingsStore(
    (state) => state.translationTarget ?? DEFAULT_TRANSLATION_TARGET
  );
  const setTranslationTarget = useSettingsStore(
    (state) => state.setTranslationTarget
  );
  const translationEnginePreference = useSettingsStore(
    (state) => state.translationEngine ?? "auto"
  );
  const { articles, loading } = useArticles();

  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<ComprehensionQuiz | null>(null);
  const [articleTitle, setArticleTitle] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grading, setGrading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pastQuizzes, setPastQuizzes] = useState<ComprehensionQuiz[]>([]);
  const [translateAll, setTranslateAll] = useState(false);
  const [translatedQuestionIds, setTranslatedQuestionIds] = useState<string[]>(
    []
  );
  // Questions hidden while "Translate all" is on
  const [hiddenQuestionIds, setHiddenQuestionIds] = useState<string[]>([]);

  // Follow the open quiz's language; otherwise the active language
  const {
    script: chineseScript,
    convert,
    setChineseScript,
  } = useChineseScript(quiz?.language ?? activeLanguage);

  const aiReady = isAIConfigured(aiSettings);

  // Translation: one shared request for every requested question line, so
  // per-question and "translate all" controls reuse the same cache and state.
  const sameLanguage = quiz !== null && quiz.language === translationTarget;
  const requestedLines = useMemo(
    () =>
      quiz
        ? collectQuizLines(
            quiz.questions,
            (id) =>
              translateAll
                ? !hiddenQuestionIds.includes(id)
                : translatedQuestionIds.includes(id),
            convert,
            { includeAnswer: done, includeFeedback: done }
          )
        : [],
    [
      quiz,
      translateAll,
      translatedQuestionIds,
      hiddenQuestionIds,
      convert,
      done,
    ]
  );
  const requestedSentences = useMemo(
    () => requestedLines.map((line) => line.text),
    [requestedLines]
  );
  const {
    translations,
    loading: translationLoading,
    error: translationError,
    retry: retryTranslation,
    engine: translationEngineUsed,
    downloadProgress: translationDownloadProgress,
    noEngine,
  } = useSentenceTranslation({
    sentences: requestedSentences,
    language: quiz?.language ?? activeLanguage,
    target: translationTarget,
    enabled: hydrated && !sameLanguage && requestedSentences.length > 0,
  });
  const anyTranslationRequested =
    hydrated && !sameLanguage && requestedSentences.length > 0;
  const translationById = useMemo(() => {
    const map = new Map<string, string>();
    requestedLines.forEach((line, index) => {
      const value = translations?.[index];
      if (value !== undefined) map.set(line.id, value);
    });
    return map;
  }, [requestedLines, translations]);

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

  function resetTranslationControls() {
    setTranslateAll(false);
    setTranslatedQuestionIds([]);
    setHiddenQuestionIds([]);
  }

  function toggleQuestionTranslation(id: string) {
    // While "Translate all" is on, the per-question button hides that one
    if (translateAll) {
      setHiddenQuestionIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
      return;
    }
    setTranslatedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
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
      resetTranslationControls();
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
    resetTranslationControls();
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
    resetTranslationControls();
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
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ChineseScriptSelect
              language={quiz.language}
              value={chineseScript}
              onChange={setChineseScript}
            />
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">To</span>
              <TranslationTargetSelect
                value={translationTarget}
                onChange={setTranslationTarget}
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant={translateAll ? "secondary" : "outline"}
              onClick={() => setTranslateAll((prev) => !prev)}
              disabled={sameLanguage}
              aria-pressed={translateAll}
              aria-label={
                translateAll
                  ? "Hide translations for all questions"
                  : "Translate all questions"
              }
              title={
                translateAll
                  ? "Hide translations for every question"
                  : "Translate every question and its options"
              }
            >
              <Languages className="h-4 w-4" />
              {translateAll ? "Hide all translations" : "Translate all"}
            </Button>
          </div>
        </div>

        {sameLanguage && (
          <p className="mb-4 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
            The target language matches the quiz language, so there is nothing
            to translate. Pick another target language to translate the
            questions.
          </p>
        )}

        {anyTranslationRequested && translationError && (
          <p
            role="alert"
            className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-destructive/50 p-3 text-sm text-destructive"
          >
            {translationError}
            <Button variant="outline" size="sm" onClick={retryTranslation}>
              Retry
            </Button>
          </p>
        )}

        {anyTranslationRequested &&
          translationLoading &&
          translationDownloadProgress === null && (
            <p className="mb-4 text-sm text-muted-foreground">Translating…</p>
          )}

        {anyTranslationRequested &&
          translationLoading &&
          translationDownloadProgress !== null && (
            <p className="mb-4 text-sm text-muted-foreground">
              Downloading offline translation model…{" "}
              {Math.round(translationDownloadProgress * 100)}%
            </p>
          )}

        {anyTranslationRequested &&
          !translationLoading &&
          translationEngineUsed && (
            <p className="mb-4 text-xs text-muted-foreground">
              {translationEngineUsed === "on-device"
                ? "On-device translation"
                : translationEngineUsed === "azure"
                  ? "Azure Translator"
                  : "AI translation"}
            </p>
          )}

        {anyTranslationRequested && noEngine && (
          <p className="mb-4 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
            {translationEnginePreference === "on-device"
              ? "On-device translation is not supported in this browser."
              : translationEnginePreference === "azure"
                ? "Azure Translator is not configured or you are offline."
                : translationEnginePreference === "auto"
                  ? "No translation engine is available: add Azure Translator or an AI provider, or use a browser with on-device translation."
                  : "AI translation is not configured."}{" "}
            <Link href="/settings" className="underline">
              Open Settings
            </Link>{" "}
            {translationEnginePreference === "on-device"
              ? "to choose another engine or add a translation provider."
              : "to add a translation provider."}
          </p>
        )}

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
            <ComprehensionQuestionCard
              key={question.id}
              index={index}
              question={question}
              convert={convert}
              target={translationTarget}
              done={done}
              answer={answers[question.id] ?? question.userAnswer}
              onAnswer={(value) => answerQuestion(question.id, value)}
              translateRequested={
                !sameLanguage &&
                (translateAll
                  ? !hiddenQuestionIds.includes(question.id)
                  : translatedQuestionIds.includes(question.id))
              }
              onToggleTranslate={() => toggleQuestionTranslation(question.id)}
              translateDisabled={sameLanguage}
              translationFor={(lineKey) =>
                translationById.get(`${question.id}:${lineKey}`)
              }
            />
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
