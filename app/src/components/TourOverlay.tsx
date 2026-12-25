import { For, onCleanup, onMount } from "solid-js";
import { TOUR_STEPS, type TourStep } from "../lib/tour";

/** Lightweight, dismissible step-by-step walkthrough for MediaSmith. */
export function TourOverlay(props: {
  step: number;
  onPrev: () => void;
  onNext: () => void;
  onDismiss: () => void;
  onJumpTool?: (tool: TourStep["suggestedTool"]) => void;
}) {
  const current = () => TOUR_STEPS[Math.min(TOUR_STEPS.length - 1, Math.max(0, props.step))];
  const isLast = () => props.step >= TOUR_STEPS.length - 1;

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      props.onDismiss();
    }
  };
  onMount(() => window.addEventListener("keydown", onKey));
  onCleanup(() => window.removeEventListener("keydown", onKey));

  return (
    <div class="sm-backdrop" onClick={props.onDismiss}>
      <div class="sm-dialog tour-dlg" role="dialog" aria-label="MediaSmith guided tour" onClick={(ev) => ev.stopPropagation()}>
        <div class="row">
          <span class="sm-chip sm-chip--hue">{current().stage}</span>
          <span class="grow" />
          <span class="dim small">{props.step + 1} / {TOUR_STEPS.length}</span>
          <button class="sm-btn sm-btn--ghost sm-btn--icon" title="Close tour" onClick={props.onDismiss}>✕</button>
        </div>
        <h2>{current().title}</h2>
        <p class="tour-body">{current().body}</p>
        <p class="tour-tip">{current().tip}</p>
        <div class="tour-dots" aria-hidden="true">
          <For each={TOUR_STEPS}>{(_, i) => <i class={i() === props.step ? "on" : i() < props.step ? "done" : ""} />}</For>
        </div>
        <div class="row end">
          <button class="sm-btn sm-btn--ghost" onClick={props.onDismiss}>Skip</button>
          <span class="grow" />
          <button class="sm-btn" disabled={props.step === 0} onClick={props.onPrev}>Back</button>
          <button class="sm-btn sm-btn--primary" onClick={() => {
            if (isLast() && props.onJumpTool) props.onJumpTool(current().suggestedTool);
            props.onNext();
          }}>{isLast() ? "Get started" : "Next →"}</button>
        </div>
      </div>
    </div>
  );
}
