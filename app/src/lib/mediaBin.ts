/** Shared Media Bin: tracks imported, sample, and exported media items
 *  across all MediaSmith tabs/stages so outputs can be reused without
 *  re-selecting files from disk. */
import type { ExportPreset } from "@mediasmith/platform";
import type { StorageLike } from "./tour";

export type MediaBinOrigin = "imported" | "sample" | "export";
export type MediaBinStage = "clip" | "caption" | "gif" | "export";
export type MediaBinFilter = "all" | "clips" | "exports";

export interface MediaBinItem {
  id: string;
  name: string;
  /** Playable source path (desktop) or blob/object URL (current browser session). */
  source: string;
  durationMs: number;
  origin: MediaBinOrigin;
  stage: MediaBinStage;
  preset?: ExportPreset;
  addedAt: number;
}

export const MEDIA_BIN_STORAGE_KEY = "mediasmith.mediabin.v1";
const MAX_BIN_ITEMS = 40;

/** Returns true if a source looks like a local file path or URL that can be loaded on the timeline. */
export function isReusableVideoSource(item: Pick<MediaBinItem, "source" | "preset">): boolean {
  if (!item.source) return false;
  if (item.preset === "gif" || item.source.toLowerCase().endsWith(".gif")) return false;
  return true;
}

/** Add or update a media item in the bin (deduped by source, newest first). */
export function upsertBinItem(
  items: readonly MediaBinItem[],
  incoming: Omit<MediaBinItem, "id" | "addedAt"> & { id?: string; addedAt?: number },
): MediaBinItem[] {
  const now = incoming.addedAt ?? Date.now();
  const existing = items.find((x) => x.source === incoming.source);
  const entry: MediaBinItem = {
    id: incoming.id ?? existing?.id ?? `bin-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: incoming.name || existing?.name || "Untitled media",
    source: incoming.source,
    durationMs: Math.max(0, Math.round(incoming.durationMs)),
    origin: incoming.origin,
    stage: incoming.stage,
    preset: incoming.preset ?? existing?.preset,
    addedAt: now,
  };
  const rest = items.filter((x) => x.source !== incoming.source);
  return [entry, ...rest].slice(0, MAX_BIN_ITEMS);
}

export function removeBinItem(items: readonly MediaBinItem[], id: string): MediaBinItem[] {
  return items.filter((x) => x.id !== id);
}

export function filterBinItems(items: readonly MediaBinItem[], filter: MediaBinFilter): MediaBinItem[] {
  if (filter === "clips") return items.filter((x) => x.origin !== "export");
  if (filter === "exports") return items.filter((x) => x.origin === "export");
  return [...items];
}

/** Loads persisted bin items, dropping browser blob: URLs that expire on reload. */
export function readMediaBin(storage: StorageLike | null | undefined): MediaBinItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(MEDIA_BIN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is MediaBinItem =>
          !!x &&
          typeof x.id === "string" &&
          typeof x.name === "string" &&
          typeof x.source === "string" &&
          !x.source.startsWith("blob:") &&
          typeof x.durationMs === "number",
      )
      .slice(0, MAX_BIN_ITEMS);
  } catch {
    return [];
  }
}

/** Persists durable bin items (skipping ephemeral browser blob: URLs). */
export function writeMediaBin(storage: StorageLike | null | undefined, items: readonly MediaBinItem[]): void {
  if (!storage) return;
  try {
    const durable = items.filter((x) => !x.source.startsWith("blob:")).slice(0, MAX_BIN_ITEMS);
    storage.setItem(MEDIA_BIN_STORAGE_KEY, JSON.stringify(durable));
  } catch {
    // Ignore storage errors.
  }
}
