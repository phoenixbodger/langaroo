import { describe, expect, it } from "vitest";
import {
  azurePitchPercent,
  azureRatePercent,
  azureTicksToSeconds,
  azureVoiceForLanguage,
  buildAzureHighlightTimeline,
  buildAzureSsml,
  escapeXml,
  highlightAtTime,
  isAzureVoiceShortName,
  mapAzureWordBoundary,
  resolveAzureSpeechConfig,
  resolveAzureVoice,
} from "./azure";

describe("escapeXml", () => {
  it("escapes XML special characters", () => {
    expect(escapeXml(`a & b < c > d "e" 'f'`)).toBe(
      "a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;"
    );
  });
});

describe("prosody percentages", () => {
  it("maps rate and pitch to signed relative percentages", () => {
    expect(azureRatePercent(1)).toBe(0);
    expect(azureRatePercent(0.5)).toBe(-50);
    expect(azureRatePercent(1.75)).toBe(75);
    expect(azureRatePercent(5)).toBe(100);
    expect(azurePitchPercent(1)).toBe(0);
    expect(azurePitchPercent(0)).toBe(-50);
    expect(azurePitchPercent(2)).toBe(50);
    expect(azurePitchPercent(-1)).toBe(-50);
  });
});

describe("buildAzureSsml", () => {
  it("builds SSML with voice, rate and pitch", () => {
    const info = buildAzureSsml({
      text: "Hola mundo",
      lang: "es-ES",
      voice: "es-ES-ElviraNeural",
      rate: 1.1,
      pitch: 1.2,
    });
    expect(info.ssml).toContain('<speak version="1.0"');
    expect(info.ssml).toContain('xml:lang="es-ES"');
    expect(info.ssml).toContain('<voice name="es-ES-ElviraNeural">');
    expect(info.ssml).toContain('<prosody rate="+10%" pitch="+10%">');
    expect(
      info.ssml.slice(
        info.textOffset,
        info.textOffset + info.escapedText.length
      )
    ).toBe("Hola mundo");
  });

  it("escapes the sentence and maps escaped offsets to raw offsets", () => {
    const info = buildAzureSsml({
      text: "a & b",
      lang: "en-US",
      voice: "en-US-AriaNeural",
      rate: 1,
      pitch: 1,
    });
    expect(info.escapedText).toBe("a &amp; b");
    expect(info.toRaw[8]).toBe(4);
  });
});

describe("mapAzureWordBoundary", () => {
  it("maps relative and absolute text offsets to raw ranges", () => {
    const info = buildAzureSsml({
      text: "Hola mundo",
      lang: "es-ES",
      voice: "v",
      rate: 1,
      pitch: 1,
    });
    expect(
      mapAzureWordBoundary(info, {
        textOffset: 5,
        wordLength: 5,
        text: "mundo",
      })
    ).toEqual({ charStart: 5, charEnd: 10 });
    expect(
      mapAzureWordBoundary(info, {
        textOffset: info.textOffset + 5,
        wordLength: 5,
        text: "mundo",
      })
    ).toEqual({ charStart: 5, charEnd: 10 });
  });

  it("handles XML-escaped characters", () => {
    const info = buildAzureSsml({
      text: "a & b",
      lang: "en-US",
      voice: "v",
      rate: 1,
      pitch: 1,
    });
    expect(
      mapAzureWordBoundary(info, {
        textOffset: info.textOffset + 8,
        wordLength: 1,
        text: "b",
      })
    ).toEqual({ charStart: 4, charEnd: 5 });
  });

  it("returns null when the offset is out of range", () => {
    const info = buildAzureSsml({
      text: "Hola",
      lang: "es-ES",
      voice: "v",
      rate: 1,
      pitch: 1,
    });
    expect(
      mapAzureWordBoundary(info, { textOffset: 999, wordLength: 4 })
    ).toBeNull();
  });
});

describe("azure highlight timeline", () => {
  it("converts 100-nanosecond ticks to seconds", () => {
    expect(azureTicksToSeconds(0)).toBe(0);
    expect(azureTicksToSeconds(10_000_000)).toBe(1);
    expect(azureTicksToSeconds(2_500_000)).toBe(0.25);
  });

  it("sorts boundary events by audio time and drops empty ranges", () => {
    const timeline = buildAzureHighlightTimeline([
      { timeSeconds: 1.2, charStart: 6, charEnd: 11 },
      { timeSeconds: 0.4, charStart: 0, charEnd: 5 },
      { timeSeconds: 0.9, charStart: 3, charEnd: 3 },
      { timeSeconds: -1, charStart: 5, charEnd: 6 },
    ]);
    expect(timeline).toEqual([
      { timeSeconds: 0, charStart: 5, charEnd: 6 },
      { timeSeconds: 0.4, charStart: 0, charEnd: 5 },
      { timeSeconds: 1.2, charStart: 6, charEnd: 11 },
    ]);
  });

  it("finds the word at a playback position and holds it until the next", () => {
    const timeline = buildAzureHighlightTimeline([
      { timeSeconds: 0.5, charStart: 0, charEnd: 4 },
      { timeSeconds: 1.5, charStart: 5, charEnd: 10 },
    ]);
    expect(highlightAtTime(timeline, 0)).toBeNull();
    expect(highlightAtTime(timeline, 0.49)).toBeNull();
    expect(highlightAtTime(timeline, 0.5)).toEqual({ charStart: 0, charEnd: 4 });
    expect(highlightAtTime(timeline, 1.49)).toEqual({ charStart: 0, charEnd: 4 });
    expect(highlightAtTime(timeline, 1.5)).toEqual({
      charStart: 5,
      charEnd: 10,
    });
    expect(highlightAtTime(timeline, 99)).toEqual({
      charStart: 5,
      charEnd: 10,
    });
    expect(highlightAtTime([], 1)).toBeNull();
    expect(highlightAtTime(timeline, Number.NaN)).toBeNull();
  });
});

describe("azureVoiceForLanguage", () => {
  it("prefers fetched voices and otherwise uses the curated default", () => {
    expect(azureVoiceForLanguage("es-ES")).toBe("es-ES-ElviraNeural");
    expect(azureVoiceForLanguage("zh-CN")).toBe("zh-CN-XiaoxiaoNeural");
    expect(
      azureVoiceForLanguage("es-ES", [
        { ShortName: "es-MX-JorgeNeural", DisplayName: "Jorge", Locale: "es-MX" },
      ])
    ).toBe("es-MX-JorgeNeural");
    expect(
      azureVoiceForLanguage("ja-JP", [
        { ShortName: "ja-JP-KeitaNeural", DisplayName: "Keita", Locale: "ja-JP" },
        { ShortName: "en-US-AriaNeural", DisplayName: "Aria", Locale: "en-US" },
      ])
    ).toBe("ja-JP-KeitaNeural");
  });
});

describe("isAzureVoiceShortName", () => {
  it("accepts Azure neural voice short names only", () => {
    expect(isAzureVoiceShortName("zh-CN-XiaoxiaoNeural")).toBe(true);
    expect(isAzureVoiceShortName("es-ES-ElviraNeural")).toBe(true);
    expect(isAzureVoiceShortName("en-US-AvaMultilingualNeural")).toBe(true);
    expect(isAzureVoiceShortName("zh-CN-liaoning-XiaobeiNeural")).toBe(true);
    // Browser voices must never be sent to Azure
    expect(isAzureVoiceShortName("Google 國語（臺灣）")).toBe(false);
    expect(isAzureVoiceShortName("Tingting")).toBe(false);
    expect(
      isAzureVoiceShortName(
        "Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)"
      )
    ).toBe(false);
    expect(isAzureVoiceShortName("")).toBe(false);
  });
});

describe("resolveAzureVoice", () => {
  it("keeps a valid Azure voice and rejects browser voice names", () => {
    expect(resolveAzureVoice("zh-CN-YunxiNeural", "zh-CN")).toBe(
      "zh-CN-YunxiNeural"
    );
    expect(resolveAzureVoice("Google 國語（臺灣）", "zh-CN")).toBe(
      "zh-CN-XiaoxiaoNeural"
    );
    expect(resolveAzureVoice(undefined, "es-ES")).toBe("es-ES-ElviraNeural");
    expect(resolveAzureVoice("  ", "ja-JP")).toBe("ja-JP-NanamiNeural");
  });

  it("prefers a saved voice that exists in the fetched list", () => {
    const voices = [
      { ShortName: "pt-BR-ThalitaNeural", DisplayName: "Thalita", Locale: "pt-BR" },
      { ShortName: "en-US-AriaNeural", DisplayName: "Aria", Locale: "en-US" },
    ];
    expect(resolveAzureVoice("pt-BR-ThalitaNeural", "pt-BR", voices)).toBe(
      "pt-BR-ThalitaNeural"
    );
    expect(resolveAzureVoice("Google português do Brasil", "pt-BR", voices)).toBe(
      "pt-BR-ThalitaNeural"
    );
  });
});

describe("resolveAzureSpeechConfig", () => {
  it("prefers Settings values and falls back to the shared defaults", () => {
    expect(
      resolveAzureSpeechConfig({ key: " k ", region: " westeurope " })
    ).toEqual({ key: "k", region: "westeurope" });
    expect(resolveAzureSpeechConfig({ key: "", region: "" })).toEqual({
      key: "",
      region: "eastus",
    });
  });
});
