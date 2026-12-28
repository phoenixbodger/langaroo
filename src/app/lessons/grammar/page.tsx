"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Sparkles, SpellCheck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChineseScriptSelect } from "@/components/lessons/ChineseScriptSelect";
import { ExercisePlayer } from "@/components/lessons/ExercisePlayer";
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
import { useChineseScript } from "@/hooks/useChineseScript";
import { useHydrated } from "@/hooks/useHydrated";
import { chatCompletion, isAIConfigured } from "@/lib/ai/client";
import {
  buildExerciseMessages,
  parseGeneratedExercises,
} from "@/lib/ai/exercises";
import { getLanguage } from "@/lib/constants";
import { listLessonProgress, saveLessonProgress } from "@/lib/db/lessons";
import { getLessonsForLanguage } from "@/lib/lessons/grammar-lessons";
import { useSettingsStore } from "@/stores/settings-store";
import type {
  GrammarLesson,
  LessonExercise,
  LessonProgress,
} from "@/types";

export default function GrammarLessonsPage() {
  const hydrated = useHydrated();
  const activeLanguage = useSettingsStore((state) => state.activeLanguage);
  const aiSettings = useSettingsStore((state) => state.ai);
  const language = getLanguage(activeLanguage);

  // Simplified/Traditional Chinese (no-op for other languages)
  const {
    script: chineseScript,
    convert,
    setChineseScript,
  } = useChineseScript(activeLanguage);

  const lessons = useMemo(
    () => getLessonsForLanguage(activeLanguage),
    [activeLanguage]
  );

  const [progressMap, setProgressMap] = useState<
    Record<string, LessonProgress>
  >({});
  const [selected, setSelected] = useState<GrammarLesson | null>(null);

  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("beginner");
  const [generating, setGenerating] = useState(false);
  const [aiExercises, setAiExercises] = useState<LessonExercise[] | null>(
    null
  );
  const [aiTopic, setAiTopic] = useState("");
  const [error, setError] = useState<string | null>(null);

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
  }, [hydrated]);

  // Reset views when the active language changes
  useEffect(() => {
    setSelected(null);
    setAiExercises(null);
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
          onComplete={(score) => {
            toast.success(`Practice complete — ${score}%`);
          }}
          onExit={() => setAiExercises(null)}
        />
      </div>
    );
  }

  const aiReady = isAIConfigured(aiSettings);

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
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

      <Tabs defaultValue="lessons">
        <TabsList className="mb-4">
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="practice">AI practice</TabsTrigger>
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
      </Tabs>
    </div>
  );
}
