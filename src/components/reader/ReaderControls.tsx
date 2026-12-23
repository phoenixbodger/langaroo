"use client";

import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import type { TTSStatus } from "@/hooks/useTTS";
import type { PhoneticsMode } from "@/types";

const DEFAULT_VOICE = "__default__";

interface ReaderControlsProps {
  status: TTSStatus;
  rate: number;
  onRateChange: (rate: number) => void;
  voices: SpeechSynthesisVoice[];
  voiceURI: string | undefined;
  onVoiceChange: (voiceURI: string | undefined) => void;
  onPlayPause: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  phoneticsMode: PhoneticsMode;
  onPhoneticsModeChange: (mode: PhoneticsMode) => void;
}

export function ReaderControls({
  status,
  rate,
  onRateChange,
  voices,
  voiceURI,
  onVoiceChange,
  onPlayPause,
  onStop,
  onPrev,
  onNext,
  phoneticsMode,
  onPhoneticsModeChange,
}: ReaderControlsProps) {
  const playing = status === "speaking";
  const paused = status === "paused";

  return (
    <div className="sticky top-14 z-30 mt-4 rounded-lg border bg-background/95 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="icon"
          onClick={onPlayPause}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={onStop}
          disabled={status === "idle"}
          aria-label="Stop"
        >
          <Square className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          onClick={onPrev}
          aria-label="Previous sentence"
          title="Previous sentence"
        >
          <SkipBack className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          onClick={onNext}
          aria-label="Next sentence"
          title="Next sentence"
        >
          <SkipForward className="h-4 w-4" />
        </Button>

        <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />

        {/* Speed */}
        <div className="flex min-w-[150px] flex-1 items-center gap-2">
          <Volume2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <Slider
            value={[rate]}
            min={0.5}
            max={1.75}
            step={0.05}
            onValueChange={(values) => onRateChange(values[0] ?? 1)}
            aria-label="Speech rate"
            className="w-24"
          />
          <span className="w-10 shrink-0 text-xs tabular-nums text-muted-foreground">
            {rate.toFixed(2)}×
          </span>
        </div>

        {/* Voice */}
        <Select
          value={voiceURI ?? DEFAULT_VOICE}
          onValueChange={(value) =>
            onVoiceChange(value === DEFAULT_VOICE ? undefined : value)
          }
        >
          <SelectTrigger
            className="w-[170px]"
            aria-label="Voice"
            disabled={voices.length === 0}
          >
            <SelectValue placeholder="Default voice" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={DEFAULT_VOICE}>Default voice</SelectItem>
            {voices.map((voice) => (
              <SelectItem key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name} ({voice.lang})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Phonetics mode */}
        <Select
          value={phoneticsMode}
          onValueChange={(value) =>
            onPhoneticsModeChange(value as PhoneticsMode)
          }
        >
          <SelectTrigger className="w-[140px]" aria-label="Phonetics mode">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="off">Phonetics off</SelectItem>
            <SelectItem value="inline">Phonetic text</SelectItem>
            <SelectItem value="ruby">Ruby text</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {paused && (
        <p className="mt-2 text-xs text-muted-foreground">
          Paused — press play to resume from this sentence.
        </p>
      )}
    </div>
  );
}
