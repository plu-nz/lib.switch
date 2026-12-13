/** Maps the store's change status onto the progress stepper (Commit, Deploy, Live). */
import type { ChangeStatus } from "./store.js";
export type StepKey = "commit" | "deploy" | "live";
export type StepState = "done" | "current" | "failed" | "todo";
export interface Step {
  key: StepKey;
  state: StepState;
}
export type StatusTone = "neutral" | "ok" | "warning" | "danger";
const KEYS: StepKey[] = ["commit", "deploy", "live"];
/** Index of the active step; 3 means everything is done. */
const ACTIVE: Record<Exclude<ChangeStatus["step"], "opened" | "closed" | "updated">, number> = {
  committing: 0,
  waitingDeploy: 1,
  deploying: 1,
  propagating: 2,
  live: 3,
  failed: 1,
  timeout: 2,
};
/** The three steps of a change that is committed directly; undefined for a pull request, which has no deploy to follow. */
export function stepper(status: ChangeStatus): Step[] | undefined {
  if (status.route === "pull_request" || status.step === "opened" || status.step === "closed" || status.step === "updated") return undefined;
  const active = ACTIVE[status.step];
  return KEYS.map((key, i) => ({
    key,
    state: i < active ? "done" : i > active ? "todo" : status.step === "failed" ? "failed" : "current",
  }));
}
export function tone(status: ChangeStatus): StatusTone {
  if (status.step === "failed") return "danger";
  if (status.step === "timeout") return "warning";
  return status.step === "live" ? "ok" : "neutral";
}
