import { presaleTimeline, type StepState } from "../lib/timeline";
import type { PresaleSnapshot } from "../lib/presale";

const MARK: Record<StepState, string> = { done: "✓", current: "●", todo: "", failed: "✕" };

export function Timeline({ s }: { s: PresaleSnapshot }) {
  const steps = presaleTimeline(s);
  return (
    <ol className="timeline" aria-label="Presale progress">
      {steps.map((step) => (
        <li key={step.id} className={`tl-${step.state}`} aria-current={step.state === "current" ? "step" : undefined}>
          <span className="tl-dot" aria-hidden="true">{MARK[step.state]}</span>
          <span className="tl-label">{step.label}</span>
        </li>
      ))}
    </ol>
  );
}
