import { describe, expect, it } from "vitest";
import { resolveTTSEngine } from "./engine";

describe("resolveTTSEngine", () => {
  it("auto prefers Azure when ready and online, else browser voices", () => {
    expect(
      resolveTTSEngine({
        preference: "auto",
        azureReady: true,
        online: true,
        browserSupported: true,
      })
    ).toBe("azure");
    expect(
      resolveTTSEngine({
        preference: "auto",
        azureReady: true,
        online: false,
        browserSupported: true,
      })
    ).toBe("browser");
    expect(
      resolveTTSEngine({
        preference: "auto",
        azureReady: false,
        online: true,
        browserSupported: true,
      })
    ).toBe("browser");
    expect(
      resolveTTSEngine({
        preference: "auto",
        azureReady: false,
        online: true,
        browserSupported: false,
      })
    ).toBeNull();
  });

  it("honours explicit preferences", () => {
    expect(
      resolveTTSEngine({
        preference: "azure",
        azureReady: true,
        online: true,
        browserSupported: false,
      })
    ).toBe("azure");
    expect(
      resolveTTSEngine({
        preference: "azure",
        azureReady: true,
        online: false,
        browserSupported: true,
      })
    ).toBeNull();
    expect(
      resolveTTSEngine({
        preference: "azure",
        azureReady: false,
        online: true,
        browserSupported: true,
      })
    ).toBeNull();
    expect(
      resolveTTSEngine({
        preference: "browser",
        azureReady: true,
        online: true,
        browserSupported: true,
      })
    ).toBe("browser");
    expect(
      resolveTTSEngine({
        preference: "browser",
        azureReady: true,
        online: true,
        browserSupported: false,
      })
    ).toBeNull();
  });
});
