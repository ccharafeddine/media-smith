import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { formatTime } from "@mediasmith/ui";
import {
  filterBinItems,
  isReusableVideoSource,
  type MediaBinFilter,
  type MediaBinItem,
} from "../lib/mediaBin";

/** Slide-over Shared Media Bin drawer: reuse imported clips and exported
 *  outputs across stages without re-selecting files from disk. */
export function MediaBinDrawer(props: {
  items: readonly MediaBinItem[];
  onClose: () => void;
  onAddToTimeline: (item: MediaBinItem) => void;
  onAddOverlay: (item: MediaBinItem) => void;
  onHandoffCaption: (item: MediaBinItem) => void;
  onHandoffGif: (item: MediaBinItem) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onImport: () => void;
}) {
  const [filter, setFilter] = createSignal<MediaBinFilter>("all");
  const visible = () => filterBinItems(props.items, filter());

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      props.onClose();
    }
  };
  onMount(() => window.addEventListener("keydown", onKey));
  onCleanup(() => window.removeEventListener("keydown", onKey));

  return (
    <div class="sm-backdrop bin-backdrop" onClick={props.onClose}>
      <aside class="bin-drawer" role="dialog" aria-label="Shared Media Bin" onClick={(ev) => ev.stopPropagation()}>
        <div class="bin-head">
          <div>
            <h2>Media Bin</h2>
            <p class="dim small">Reuse imported clips and exports across Clip → Caption → GIF/Export</p>
          </div>
          <button class="sm-btn sm-btn--ghost sm-btn--icon" title="Close" onClick={props.onClose}>✕</button>
        </div>
        <div class="bin-bar">
          <div class="bin-filters">
            <button class={"bin-pill" + (filter() === "all" ? " on" : "")} onClick={() => setFilter("all")}>All ({props.items.length})</button>
            <button class={"bin-pill" + (filter() === "clips" ? " on" : "")} onClick={() => setFilter("clips")}>Clips</button>
            <button class={"bin-pill" + (filter() === "exports" ? " on" : "")} onClick={() => setFilter("exports")}>Exports</button>
          </div>
          <Show when={props.items.length > 0}>
            <button class="sm-btn sm-btn--ghost sm-btn--sm" onClick={props.onClear}>Clear</button>
          </Show>
        </div>
        <div class="bin-list">
          <For each={visible()} fallback={
            <div class="bin-empty">
              <p>No media in this bin yet.</p>
              <p class="dim small">Imported videos, the bundled sample, and completed exports show up here automatically.</p>
              <button class="sm-btn sm-btn--primary sm-btn--sm" onClick={props.onImport}>⇣ Import video</button>
            </div>
          }>{(item) => {
            const reusable = isReusableVideoSource(item);
            return (
              <div class="bin-item">
                <div class="bin-item__top">
                  <span class={"bin-tag tag-" + item.origin}>{item.origin === "export" ? (item.preset?.toUpperCase() ?? "EXPORT") : item.origin === "sample" ? "SAMPLE" : "CLIP"}</span>
                  <b class="grow ellip" title={item.name}>{item.name}</b>
                  <span class="sm-num dim small">{formatTime(item.durationMs)}</span>
                  <button class="sm-btn sm-btn--ghost sm-btn--icon" title="Remove from bin" onClick={() => props.onRemove(item.id)}>✕</button>
                </div>
                <div class="bin-item__actions">
                  <Show when={reusable}>
                    <button class="sm-btn sm-btn--sm" onClick={() => props.onAddToTimeline(item)}>＋ Timeline</button>
                    <button class="sm-btn sm-btn--sm sm-btn--ghost" onClick={() => props.onAddOverlay(item)}>＋ PiP</button>
                  </Show>
                  <button class="sm-btn sm-btn--sm sm-btn--ghost" onClick={() => props.onHandoffCaption(item)}>→ Captions</button>
                  <button class="sm-btn sm-btn--sm sm-btn--ghost" onClick={() => props.onHandoffGif(item)}>→ GIF</button>
                </div>
              </div>
            );
          }}</For>
        </div>
      </aside>
    </div>
  );
}
