import { describe, expect, it } from "vitest";
import {
  filterBinItems,
  isReusableVideoSource,
  MEDIA_BIN_STORAGE_KEY,
  readMediaBin,
  removeBinItem,
  upsertBinItem,
  writeMediaBin,
  type MediaBinItem,
} from "./mediaBin";
import type { StorageLike } from "./tour";

function memStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
  };
}

describe("shared media bin", () => {
  it("upserts, deduplicates by source, orders newest-first, and removes items", () => {
    let bin: MediaBinItem[] = [];
    bin = upsertBinItem(bin, { name: "intro.mp4", source: "/clips/intro.mp4", durationMs: 4200, origin: "imported", stage: "clip", addedAt: 100 });
    bin = upsertBinItem(bin, { name: "cut.mp4", source: "/out/cut.mp4", durationMs: 3000, origin: "export", stage: "export", preset: "vertical", addedAt: 200 });
    expect(bin.map((x) => x.name)).toEqual(["cut.mp4", "intro.mp4"]);

    // Updating an existing source moves it to top and keeps its id.
    const origId = bin[1].id;
    bin = upsertBinItem(bin, { name: "intro-v2.mp4", source: "/clips/intro.mp4", durationMs: 4200, origin: "imported", stage: "caption", addedAt: 300 });
    expect(bin).toHaveLength(2);
    expect(bin[0].id).toBe(origId);
    expect(bin[0].name).toBe("intro-v2.mp4");
    expect(bin[0].stage).toBe("caption");

    expect(filterBinItems(bin, "clips")).toHaveLength(1);
    expect(filterBinItems(bin, "exports")).toHaveLength(1);
    expect(filterBinItems(bin, "all")).toHaveLength(2);

    bin = removeBinItem(bin, origId);
    expect(bin).toHaveLength(1);
    expect(bin[0].name).toBe("cut.mp4");
  });

  it("persists durable paths and strips ephemeral blob URLs on save/reload", () => {
    const s = memStorage();
    const bin = upsertBinItem(
      upsertBinItem([], { name: "local.mp4", source: "C:/videos/local.mp4", durationMs: 5000, origin: "imported", stage: "clip", addedAt: 10 }),
      { name: "web.mp4", source: "blob:https://example.local/123", durationMs: 2000, origin: "imported", stage: "clip", addedAt: 20 },
    );
    writeMediaBin(s, bin);
    const reloaded = readMediaBin(s);
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0].source).toBe("C:/videos/local.mp4");

    // Handles corrupt JSON gracefully.
    s.setItem(MEDIA_BIN_STORAGE_KEY, "{not-json");
    expect(readMediaBin(s)).toEqual([]);
  });

  it("flags GIF exports as non-timeline video sources", () => {
    expect(isReusableVideoSource({ source: "/out/loop.gif", preset: "gif" })).toBe(false);
    expect(isReusableVideoSource({ source: "/out/clip.mp4", preset: "vertical" })).toBe(true);
    expect(isReusableVideoSource({ source: "" })).toBe(false);
  });
});
