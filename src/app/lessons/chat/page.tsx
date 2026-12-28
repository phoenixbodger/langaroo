"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Square,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ChineseScriptSelect } from "@/components/lessons/ChineseScriptSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useChineseScript } from "@/hooks/useChineseScript";
import { useHydrated } from "@/hooks/useHydrated";
import { chatCompletion, isAIConfigured } from "@/lib/ai/client";
import { buildTutorMessages } from "@/lib/ai/prompts";
import { CHAT_SCENARIOS, getLanguage } from "@/lib/constants";
import {
  appendChatMessage,
  createChatSession,
  deleteChatSession,
  listChatSessions,
  updateChatSessionTitle,
} from "@/lib/db/lessons";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import type { ChatSession } from "@/types";

export default function ChatPage() {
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

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [current, setCurrent] = useState<ChatSession | null>(null);
  const [scenario, setScenario] = useState<string>("free-talk");
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const streamedTextRef = useRef("");
  const currentRef = useRef<ChatSession | null>(null);

  useEffect(() => {
    streamedTextRef.current = streamedText;
  }, [streamedText]);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  const aiReady = isAIConfigured(aiSettings);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    listChatSessions(activeLanguage)
      .then((list) => {
        if (!cancelled) setSessions(list);
      })
      .catch((err) => console.error("Failed to load sessions", err));
    setCurrent(null);
    setStreamedText("");
    setError(null);
    return () => {
      cancelled = true;
    };
  }, [hydrated, activeLanguage]);

  // Keep the newest message in view
  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [current?.messages.length, streamedText]);

  async function createSession(): Promise<ChatSession> {
    const scenarioDef =
      CHAT_SCENARIOS.find((item) => item.id === scenario) ?? CHAT_SCENARIOS[0];
    const session = await createChatSession({
      language: activeLanguage,
      scenario: scenarioDef.id,
      title: scenarioDef.label,
    });
    setSessions((prev) => [session, ...prev]);
    setCurrent(session);
    setError(null);
    setStreamedText("");
    return session;
  }

  async function handleDelete(session: ChatSession) {
    await deleteChatSession(session.id);
    setSessions((prev) => prev.filter((item) => item.id !== session.id));
    if (current?.id === session.id) setCurrent(null);
    toast.success("Conversation deleted");
  }

  async function finishAssistantMessage(base: ChatSession, content: string) {
    if (!content) return;
    const assistantMessage = await appendChatMessage(base.id, {
      role: "assistant",
      content,
    });
    if (!assistantMessage) return;
    const updated: ChatSession = {
      ...base,
      messages: [...base.messages, assistantMessage],
    };
    currentRef.current = updated;
    setCurrent((prev) => (prev && prev.id === base.id ? updated : prev));
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || streaming) return;
    if (!aiReady) {
      setError("AI is not configured. Open Settings to choose a provider.");
      return;
    }
    setError(null);
    setInput("");

    const session = current ?? (await createSession());
    const userMessage = await appendChatMessage(session.id, {
      role: "user",
      content: text,
    });
    if (!userMessage) return;
    const withUser: ChatSession = {
      ...session,
      messages: [...session.messages, userMessage],
    };
    currentRef.current = withUser;
    setCurrent(withUser);

    const scenarioDef =
      CHAT_SCENARIOS.find((item) => item.id === withUser.scenario) ??
      CHAT_SCENARIOS[0];
    const history = withUser.messages.map((message) => ({
      role: message.role,
      content: message.content,
    }));

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setStreamedText("");

    try {
      const reply = await chatCompletion({
        settings: aiSettings,
        messages: buildTutorMessages(
          activeLanguage,
          scenarioDef.prompt,
          history
        ),
        signal: controller.signal,
        onToken: (token) => setStreamedText((prev) => prev + token),
      });
      await finishAssistantMessage(withUser, reply.trim());

      if (withUser.messages.length === 1) {
        const title = text.length > 40 ? `${text.slice(0, 40)}…` : text;
        await updateChatSessionTitle(withUser.id, title);
        setSessions((prev) =>
          prev.map((item) =>
            item.id === withUser.id ? { ...item, title } : item
          )
        );
        setCurrent((prev) =>
          prev && prev.id === withUser.id ? { ...prev, title } : prev
        );
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        await finishAssistantMessage(
          currentRef.current ?? withUser,
          streamedTextRef.current.trim()
        );
      } else {
        setError(
          err instanceof Error ? err.message : "The AI request failed."
        );
      }
    } finally {
      setStreaming(false);
      setStreamedText("");
      abortRef.current = null;
    }
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  if (current) {
    const scenarioLabel =
      CHAT_SCENARIOS.find((item) => item.id === current.scenario)?.label ??
      current.scenario;
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCurrent(null);
              setError(null);
            }}
          >
            <ArrowLeft className="h-4 w-4" /> Conversations
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              <span aria-hidden className="mr-1">
                {language.flag}
              </span>
              {language.nativeName}
            </Badge>
            <ChineseScriptSelect
              language={activeLanguage}
              value={chineseScript}
              onChange={setChineseScript}
            />
          </div>
        </div>
        <h1 className="text-xl font-bold tracking-tight">
          {convert(current.title)}
        </h1>
        <p className="mb-3 text-sm text-muted-foreground">
          AI tutor · scenario: {scenarioLabel}
        </p>

        <div
          ref={scrollRef}
          className="flex max-h-[55vh] min-h-[300px] flex-col gap-3 overflow-y-auto rounded-lg border p-4"
        >
          {current.messages.length === 0 && !streaming && (
            <p className="m-auto max-w-sm text-center text-sm text-muted-foreground">
              Say something in {language.name} to start. The tutor replies and
              gently corrects mistakes.
            </p>
          )}
          {current.messages.map((message) => (
            <div
              key={message.id}
              dir="auto"
              className={cn(
                "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
                message.role === "user"
                  ? "ml-auto bg-primary text-primary-foreground"
                  : "bg-muted"
              )}
            >
              {convert(message.content)}
            </div>
          ))}
          {streaming && (
            <div
              dir="auto"
              className="max-w-[85%] whitespace-pre-wrap rounded-lg bg-muted px-3 py-2 text-sm"
            >
              {streamedText ? (
                convert(streamedText)
              ) : (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="mt-3 flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void handleSend();
              }
            }}
            rows={2}
            dir="auto"
            placeholder={`Write in ${language.name}…`}
            className="min-h-[44px] flex-1 resize-none"
          />
          {streaming ? (
            <Button variant="outline" onClick={handleStop}>
              <Square className="h-4 w-4" /> Stop
            </Button>
          ) : (
            <Button onClick={() => void handleSend()} disabled={!input.trim()}>
              <Send className="h-4 w-4" /> Send
            </Button>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Enter to send · Shift+Enter for a new line
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <PageHeader
        icon={MessageSquare}
        title="AI Chat"
        description={`Practice conversation in ${language.name} and ask grammar questions.`}
        action={
          <ChineseScriptSelect
            language={activeLanguage}
            value={chineseScript}
            onChange={setChineseScript}
          />
        }
      />

      {!aiReady && hydrated && (
        <div className="mb-4 rounded-md border border-dashed p-3 text-sm">
          AI is not configured yet.{" "}
          <Link href="/settings" className="underline">
            Open Settings
          </Link>{" "}
          to add an OpenAI / OpenRouter key or connect a local Ollama or
          llama.cpp server.
        </div>
      )}

      <div className="mb-6 rounded-xl border p-4 sm:p-6">
        <h2 className="font-medium">Start a conversation</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick a scenario and talk with the tutor. Conversations are saved on
          this device.
        </p>

        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div className="grid flex-1 gap-2">
            <span className="text-sm font-medium" id="chat-scenario-label">
              Scenario
            </span>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-labelledby="chat-scenario-label"
            >
              {CHAT_SCENARIOS.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={scenario === item.id ? "default" : "outline"}
                  onClick={() => setScenario(item.id)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
          <Button onClick={() => void createSession()}>
            <Plus className="h-4 w-4" /> New conversation
          </Button>
        </div>
      </div>

      <h2 className="mb-3 font-medium">Recent conversations</h2>
      {sessions.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          No conversations yet. Choose a scenario above and press “New
          conversation” to begin.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex items-center gap-3 rounded-lg border p-3"
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => {
                  setCurrent(session);
                  setError(null);
                }}
              >
                <p className="truncate font-medium">
                  {convert(session.title)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {session.messages.length}{" "}
                  {session.messages.length === 1 ? "message" : "messages"} ·
                  updated {formatRelativeTime(session.updatedAt)}
                </p>
              </button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${session.title}`}
                className="text-destructive hover:text-destructive"
                onClick={() => void handleDelete(session)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
