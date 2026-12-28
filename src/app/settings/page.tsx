"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  BadgeCheck,
  Download,
  Eye,
  EyeOff,
  Languages,
  Loader2,
  RotateCcw,
  Settings,
  Upload,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useHydrated } from "@/hooks/useHydrated";
import {
  chatCompletion,
  isAIConfigured,
  isUsingSharedApiKey,
} from "@/lib/ai/client";
import {
  AI_PROVIDERS,
  CHINESE_SCRIPTS,
  DEFAULT_AI_SETTINGS,
  DEFAULT_AZURE_REGION,
  DEFAULT_SETTINGS,
  DEFAULT_TRANSLATION_SOURCE,
  DEFAULT_TRANSLATION_TARGET,
  SHARED_AZURE_SPEECH,
  SHARED_AZURE_TRANSLATOR,
  TRANSLATION_ENGINES,
  TRANSLATION_SOURCES,
  TRANSLATION_TARGETS,
  TTS_ENGINES,
} from "@/lib/constants";
import {
  downloadBackup,
  exportBackup,
  importBackup,
} from "@/lib/db/backup";
import { clearPhoneticsCache } from "@/lib/db/phonetics-cache";
import { clearTranslationCache } from "@/lib/db/translation-cache";
import { isOnDeviceTranslatorSupported } from "@/lib/translation/on-device";
import {
  resolveAzureTranslatorConfig,
  translateWithAzure,
} from "@/lib/translation/azure";
import { fetchAzureVoices, resolveAzureSpeechConfig } from "@/lib/tts/azure";
import { usePWAStore } from "@/stores/pwa-store";
import { useSettingsStore } from "@/stores/settings-store";
import type {
  AIProvider,
  ChineseScript,
  PhoneticsMode,
  TranslationEngine,
  TranslationSourceLanguage,
  TTSEngine,
} from "@/types";

export default function SettingsPage() {
  const hydrated = useHydrated();
  const ai = useSettingsStore((state) => state.ai);
  const setAISettings = useSettingsStore((state) => state.setAISettings);
  const ttsRate = useSettingsStore((state) => state.ttsRate);
  const setTtsRate = useSettingsStore((state) => state.setTtsRate);
  const ttsPitch = useSettingsStore((state) => state.ttsPitch);
  const setTtsPitch = useSettingsStore((state) => state.setTtsPitch);
  const ttsEngine = useSettingsStore((state) => state.ttsEngine ?? "auto");
  const setTtsEngine = useSettingsStore((state) => state.setTtsEngine);
  const azureSpeech = useSettingsStore(
    (state) => state.azureSpeech ?? DEFAULT_SETTINGS.azureSpeech
  );
  const setAzureSpeech = useSettingsStore((state) => state.setAzureSpeech);
  const azureTranslator = useSettingsStore(
    (state) => state.azureTranslator ?? DEFAULT_SETTINGS.azureTranslator
  );
  const setAzureTranslator = useSettingsStore(
    (state) => state.setAzureTranslator
  );
  const phoneticsMode = useSettingsStore((state) => state.phoneticsMode);
  const setPhoneticsMode = useSettingsStore((state) => state.setPhoneticsMode);
  const chineseScript = useSettingsStore(
    (state) => state.chineseScript ?? "original"
  );
  const setChineseScript = useSettingsStore((state) => state.setChineseScript);
  const translationSource = useSettingsStore(
    (state) => state.translationSource ?? DEFAULT_TRANSLATION_SOURCE
  );
  const setTranslationSource = useSettingsStore(
    (state) => state.setTranslationSource
  );
  const translationTarget = useSettingsStore(
    (state) => state.translationTarget ?? DEFAULT_TRANSLATION_TARGET
  );
  const setTranslationTarget = useSettingsStore(
    (state) => state.setTranslationTarget
  );
  const translationEngine = useSettingsStore(
    (state) => state.translationEngine ?? "auto"
  );
  const setTranslationEngine = useSettingsStore(
    (state) => state.setTranslationEngine
  );
  const resetSettings = useSettingsStore((state) => state.resetSettings);

  const canInstall = usePWAStore((state) => state.canInstall);
  const isInstalled = usePWAStore((state) => state.isInstalled);
  const promptInstall = usePWAStore((state) => state.promptInstall);

  const [showKey, setShowKey] = useState(false);
  const [showSpeechKey, setShowSpeechKey] = useState(false);
  const [showTranslatorKey, setShowTranslatorKey] = useState(false);
  const [testingSpeech, setTestingSpeech] = useState(false);
  const [testingTranslator, setTestingTranslator] = useState(false);
  const [testingAI, setTestingAI] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleTestAI() {
    setTestingAI(true);
    try {
      if (!isAIConfigured(ai)) {
        throw new Error("Set a base URL and model first.");
      }
      const reply = await chatCompletion({
        settings: { ...ai, temperature: 0 },
        messages: [{ role: "user", content: "Reply with the single word OK." }],
      });
      const trimmed = reply.trim();
      toast.success(
        `AI works (${ai.model})${trimmed ? `: “${trimmed.slice(0, 40)}”` : ""}`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI test failed.");
    } finally {
      setTestingAI(false);
    }
  }

  async function handleTestSpeech() {
    setTestingSpeech(true);
    try {
      const voices = await fetchAzureVoices(resolveAzureSpeechConfig(azureSpeech));
      if (voices.length === 0) {
        throw new Error("Azure Speech returned no voices for this region.");
      }
      toast.success(`Azure Speech works (${voices.length} voices available)`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Azure Speech test failed."
      );
    } finally {
      setTestingSpeech(false);
    }
  }

  async function handleTestTranslator() {
    setTestingTranslator(true);
    try {
      const config = resolveAzureTranslatorConfig(azureTranslator);
      const target = translationTarget === "en" ? "es" : translationTarget;
      const [translated] = await translateWithAzure(["Hello"], {
        source: "en",
        target,
        chineseScript,
        config,
      });
      toast.success(`Azure Translator works: “Hello” → “${translated}”`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Azure Translator test failed."
      );
    } finally {
      setTestingTranslator(false);
    }
  }

  async function handleExport() {
    try {
      const backup = await exportBackup();
      downloadBackup(backup);
      const total = Object.values(backup.counts).reduce(
        (sum, count) => sum + count,
        0
      );
      toast.success(`Backup downloaded (${total} items)`);
    } catch (error) {
      console.error("Backup export failed", error);
      toast.error("Could not create the backup.");
    }
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const summary = await importBackup(parsed);
      const total = Object.values(summary).reduce(
        (sum, count) => sum + (count ?? 0),
        0
      );
      toast.success(`Imported ${total} items from backup`);
    } catch (error) {
      console.error("Backup import failed", error);
      toast.error(
        error instanceof Error ? error.message : "Could not import the backup."
      );
    }
  }

  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">Loading settings…</p>
      </div>
    );
  }

  const preset =
    AI_PROVIDERS.find((provider) => provider.id === ai.provider) ??
    AI_PROVIDERS[0];
  const onDeviceSupported = isOnDeviceTranslatorSupported();
  const usingSharedKey = isUsingSharedApiKey(ai);
  const usingSharedSpeechKey =
    !azureSpeech.key.trim() && Boolean(SHARED_AZURE_SPEECH.key);
  const usingSharedTranslatorKey =
    !azureTranslator.key.trim() && Boolean(SHARED_AZURE_TRANSLATOR.key);
  const apiKeyPlaceholder = usingSharedKey
    ? "Using shared key — enter to override"
    : preset.requiresApiKey
      ? "sk-…"
      : "Not needed for local servers";

  function handleProviderChange(id: AIProvider) {
    const next = AI_PROVIDERS.find((provider) => provider.id === id);
    if (!next) return;
    setAISettings({
      provider: next.id,
      baseUrl: next.baseUrl || ai.baseUrl,
      model: next.models[0] ?? ai.model,
    });
  }

  return (
    <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
      <PageHeader
        icon={Settings}
        title="Settings"
        description="Configure the AI provider, speech and phonetics. Everything is stored only in this browser."
      />

      <div className="flex flex-col gap-4">
        {/* AI provider */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">AI provider</CardTitle>
            <CardDescription>
              Used for AI chat, reading comprehension quizzes, generated grammar
              exercises and reader translations. Any OpenAI-compatible endpoint
              works.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="ai-provider">Provider</Label>
              <Select
                value={ai.provider}
                onValueChange={(value) =>
                  handleProviderChange(value as AIProvider)
                }
              >
                <SelectTrigger id="ai-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AI_PROVIDERS.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id}>
                      {provider.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {preset.description}
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="ai-base-url">Base URL</Label>
              <Input
                id="ai-base-url"
                value={ai.baseUrl}
                onChange={(event) =>
                  setAISettings({ baseUrl: event.target.value })
                }
                placeholder="https://openrouter.ai/api/v1"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="ai-api-key">API key</Label>
              <div className="flex gap-2">
                <Input
                  id="ai-api-key"
                  type={showKey ? "text" : "password"}
                  value={ai.apiKey}
                  onChange={(event) =>
                    setAISettings({ apiKey: event.target.value })
                  }
                  placeholder={apiKeyPlaceholder}
                  autoComplete="off"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                  onClick={() => setShowKey((visible) => !visible)}
                >
                  {showKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {usingSharedKey
                  ? "This site ships a shared key for this provider, so AI features work without setup. Enter your own key to override it on this device — keys are kept in localStorage and sent only to the endpoint above."
                  : "The key is kept in localStorage on this device and is sent only to the endpoint above."}
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="ai-model">Model</Label>
              <Input
                id="ai-model"
                value={ai.model}
                onChange={(event) =>
                  setAISettings({ model: event.target.value })
                }
                placeholder="openai/gpt-4o-mini"
              />
              {preset.models.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {preset.models.map((model) => (
                    <Button
                      key={model}
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => setAISettings({ model })}
                    >
                      {model}
                    </Button>
                  ))}
                </div>
              )}
              {preset.id === "google" && preset.models.length > 1 && (
                <p className="text-xs text-muted-foreground">
                  {preset.models[0]} is the default. If it hits a quota or rate
                  limit or is unavailable, the app retries once with{" "}
                  {preset.models[1]}.
                </p>
              )}
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="ai-temperature">Temperature</Label>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {ai.temperature.toFixed(2)}
                </span>
              </div>
              <Slider
                value={[ai.temperature]}
                min={0}
                max={1.5}
                step={0.05}
                onValueChange={(values) =>
                  setAISettings({ temperature: values[0] ?? 0.7 })
                }
                aria-label="Temperature"
              />
            </div>
          </CardContent>
          <CardFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setAISettings({ ...DEFAULT_AI_SETTINGS });
                toast.success("AI settings reset");
              }}
            >
              Reset to defaults
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleTestAI()}
              disabled={testingAI}
            >
              {testingAI ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BadgeCheck className="h-4 w-4" />
              )}
              Test AI
            </Button>
            <span className="text-xs text-muted-foreground">
              Changes are saved automatically.
            </span>
          </CardFooter>
        </Card>

        {/* Speech */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Speech</CardTitle>
            <CardDescription>
              Default playback settings for the reader. Azure Speech uses a
              cloud key and needs internet (it keeps word-by-word
              highlighting); browser voices work offline. The voice itself is
              chosen per language in the reader toolbar.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="tts-engine">Speech engine</Label>
              <Select
                value={ttsEngine}
                onValueChange={(value) => setTtsEngine(value as TTSEngine)}
              >
                <SelectTrigger
                  id="tts-engine"
                  className="w-[260px]"
                  aria-label="Speech engine"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TTS_ENGINES.map((engine) => (
                    <SelectItem key={engine.id} value={engine.id}>
                      {engine.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="azure-speech-key">Azure Speech key</Label>
              <div className="flex gap-2">
                <Input
                  id="azure-speech-key"
                  type={showSpeechKey ? "text" : "password"}
                  value={azureSpeech.key}
                  onChange={(event) =>
                    setAzureSpeech({ key: event.target.value })
                  }
                  placeholder={
                    usingSharedSpeechKey
                      ? "Using shared key — enter to override"
                      : "Azure Speech key"
                  }
                  autoComplete="off"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={
                    showSpeechKey
                      ? "Hide Azure Speech key"
                      : "Show Azure Speech key"
                  }
                  onClick={() => setShowSpeechKey((visible) => !visible)}
                >
                  {showSpeechKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {usingSharedSpeechKey
                  ? "This site ships a shared Azure Speech key. Enter your own to override it on this device."
                  : SHARED_AZURE_SPEECH.key
                    ? "Your own key overrides the shared Azure Speech key on this device. Clear it to use the shared key again."
                    : "Stored in localStorage on this device and sent only to Azure Speech."}
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="azure-speech-region">Azure Speech region</Label>
              <Input
                id="azure-speech-region"
                value={azureSpeech.region}
                onChange={(event) =>
                  setAzureSpeech({ region: event.target.value })
                }
                placeholder={DEFAULT_AZURE_REGION}
              />
              <p className="text-xs text-muted-foreground">
                The Azure region of your Speech resource, e.g.{" "}
                {DEFAULT_AZURE_REGION}. It must match the resource&apos;s
                Location in Azure.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleTestSpeech()}
                disabled={testingSpeech}
              >
                {testingSpeech ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
                Test Azure Speech
              </Button>
              {(azureSpeech.key.trim() || azureSpeech.region.trim()) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setAzureSpeech({ key: "", region: "" })}
                >
                  Clear my Speech settings
                </Button>
              )}
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="tts-rate">Speech rate</Label>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {ttsRate.toFixed(2)}×
                </span>
              </div>
              <Slider
                value={[ttsRate]}
                min={0.5}
                max={1.75}
                step={0.05}
                onValueChange={(values) => setTtsRate(values[0] ?? 1)}
                aria-label="Speech rate"
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="tts-pitch">Pitch</Label>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {ttsPitch.toFixed(2)}
                </span>
              </div>
              <Slider
                value={[ttsPitch]}
                min={0}
                max={2}
                step={0.05}
                onValueChange={(values) => setTtsPitch(values[0] ?? 1)}
                aria-label="Speech pitch"
              />
            </div>
          </CardContent>
        </Card>

        {/* Phonetics */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phonetics</CardTitle>
            <CardDescription>
              How pronunciation aids are shown in the reader: off, inline
              phonetic text after each word, or ruby annotations above the
              text (pinyin, furigana, romanization).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={phoneticsMode}
              onValueChange={(value) =>
                setPhoneticsMode(value as PhoneticsMode)
              }
            >
              <SelectTrigger className="w-[220px]" aria-label="Phonetics mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">Off</SelectItem>
                <SelectItem value="inline">Inline phonetic text</SelectItem>
                <SelectItem value="ruby">Ruby text</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Chinese script */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Chinese text</CardTitle>
            <CardDescription>
              Show Chinese articles, vocabulary and lessons in Simplified or
              Traditional characters. Your saved text is never modified — this
              only changes how it is displayed (and read aloud in the reader).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={chineseScript}
              onValueChange={(value) =>
                setChineseScript(value as ChineseScript)
              }
            >
              <SelectTrigger className="w-[220px]" aria-label="Chinese script">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CHINESE_SCRIPTS.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Translation */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Translation</CardTitle>
            <CardDescription>
              The reader&apos;s translation and word-hover tooltips use this
              language pair. The source defaults to the article language; the
              target defaults to English. Auto tries Azure Translator first,
              then the AI provider above, then the browser&apos;s on-device
              translator. You can also add a manual translation when editing an
              article.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="translation-source">Source language</Label>
              <Select
                value={translationSource}
                onValueChange={(value) =>
                  setTranslationSource(value as TranslationSourceLanguage)
                }
              >
                <SelectTrigger
                  id="translation-source"
                  className="w-[220px]"
                  aria-label="Translation source language"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRANSLATION_SOURCES.map((source) => (
                    <SelectItem key={source.id} value={source.id}>
                      {source.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="translation-target">Target language</Label>
              <Select
                value={translationTarget}
                onValueChange={setTranslationTarget}
              >
                <SelectTrigger
                  id="translation-target"
                  className="w-[220px]"
                  aria-label="Translation target language"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRANSLATION_TARGETS.map((target) => (
                    <SelectItem key={target.code} value={target.code}>
                      {target.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="translation-engine">Translation engine</Label>
              <Select
                value={translationEngine}
                onValueChange={(value) =>
                  setTranslationEngine(value as TranslationEngine)
                }
              >
                <SelectTrigger
                  id="translation-engine"
                  className="w-[220px]"
                  aria-label="Translation engine"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRANSLATION_ENGINES.map((engine) => (
                    <SelectItem key={engine.id} value={engine.id}>
                      {engine.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {onDeviceSupported
                  ? "On-device translation is available in this browser. Its model is downloaded the first time you use a language pair while online, then it works offline."
                  : "On-device translation is not supported in this browser (Chrome only). AI translation still works when the provider is reachable."}
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="azure-translator-key">Azure Translator key</Label>
              <div className="flex gap-2">
                <Input
                  id="azure-translator-key"
                  type={showTranslatorKey ? "text" : "password"}
                  value={azureTranslator.key}
                  onChange={(event) =>
                    setAzureTranslator({ key: event.target.value })
                  }
                  placeholder={
                    usingSharedTranslatorKey
                      ? "Using shared key — enter to override"
                      : "Azure Translator key"
                  }
                  autoComplete="off"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={
                    showTranslatorKey
                      ? "Hide Azure Translator key"
                      : "Show Azure Translator key"
                  }
                  onClick={() => setShowTranslatorKey((visible) => !visible)}
                >
                  {showTranslatorKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {usingSharedTranslatorKey
                  ? "This site ships a shared Azure Translator key. Enter your own to override it on this device."
                  : SHARED_AZURE_TRANSLATOR.key
                    ? "Your own key overrides the shared Azure Translator key on this device. Clear it to use the shared key again."
                    : "Stored in localStorage on this device and sent only to Azure Translator."}
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="azure-translator-region">
                Azure Translator region
              </Label>
              <Input
                id="azure-translator-region"
                value={azureTranslator.region}
                onChange={(event) =>
                  setAzureTranslator({ region: event.target.value })
                }
                placeholder="canadaeast"
              />
              <p className="text-xs text-muted-foreground">
                The Azure region (Location) of your Translator resource, e.g.{" "}
                {DEFAULT_AZURE_REGION} or canadaeast. It must match the key&apos;s
                resource; leave empty for a global Translator resource.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleTestTranslator()}
                disabled={testingTranslator}
              >
                {testingTranslator ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Languages className="h-4 w-4" />
                )}
                Test Azure Translator
              </Button>
              {(azureTranslator.key.trim() ||
                azureTranslator.region.trim()) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setAzureTranslator({ key: "", region: "" })}
                >
                  Clear my Translator settings
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Backup */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Backup &amp; restore</CardTitle>
            <CardDescription>
              Export all of your articles, vocabulary, notes, conversations,
              quizzes and progress to a JSON file, or merge a previous backup
              back in. Settings and API keys are not included.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleExport()}
            >
              <Download className="h-4 w-4" /> Export backup
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" /> Import backup
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => void handleImportFile(event)}
            />
          </CardContent>
        </Card>

        {/* Data & PWA */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">App &amp; data</CardTitle>
            <CardDescription>
              Langaroo works offline. Articles, vocabulary, references,
              conversations and progress live in this browser&apos;s IndexedDB.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            {isInstalled ? (
              <Badge>
                <BadgeCheck className="mr-1 h-3.5 w-3.5" /> Installed as app
              </Badge>
            ) : canInstall ? (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  const outcome = await promptInstall();
                  if (outcome === "accepted") toast.success("Langaroo installed");
                }}
              >
                <Download className="h-4 w-4" /> Install app
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">
                Install option appears when your browser offers it (Chrome /
                Edge, over HTTPS).
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await clearPhoneticsCache();
                toast.success("Phonetics cache cleared");
              }}
            >
              Clear phonetics cache
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await clearTranslationCache();
                toast.success("Translation cache cleared");
              }}
            >
              Clear translation cache
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <RotateCcw className="h-4 w-4" /> Reset settings
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset all settings?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This resets the language, speech engine and voices,
                    phonetics, Chinese script, translation engine, Azure keys
                    and AI configuration. Your articles, words and notes are
                    kept.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      resetSettings();
                      toast.success("Settings reset");
                    }}
                  >
                    Reset
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
