import { For, Show } from "solid-js";
import { t } from "./i18n/index.js";
import { IconAlert, IconCheck, IconExternal, IconPullRequest, IconX } from "./icons.js";
import { IconButton } from "./components.js";
import { stepper, tone, type StepKey } from "./status.js";
import type { ChangeStatus } from "./store.js";
const statusKey = {
  committing: "status.committing",
  waitingDeploy: "status.waitingDeploy",
  deploying: "status.deploying",
  propagating: "status.propagating",
  live: "status.live",
  failed: "status.failed",
  timeout: "status.timeout",
  opened: "status.pullRequest",
  closed: "status.discarded",
  updated: "status.updated",
} as const;
const stepKey: Record<StepKey, "status.stepCommit" | "status.stepDeploy" | "status.stepLive"> = {
  commit: "status.stepCommit",
  deploy: "status.stepDeploy",
  live: "status.stepLive",
};
function Stepper(props: { status: ChangeStatus }) {
  return (
    <Show when={stepper(props.status)}>
      {(steps) => (
        <ol class="sw-steps" aria-label={t("status.stepsLabel")}>
          <For each={steps()}>
            {(step) => (
              <li class="sw-step" data-state={step.state}>
                <span class="sw-step__bar">
                  <Show when={step.state === "current"}>
                    <span class="sw-step__run" />
                  </Show>
                </span>
                <span class="sw-step__label">
                  <Show when={step.state === "done"}><IconCheck size={12} /></Show>
                  <Show when={step.state === "failed"}><IconX size={12} /></Show>
                  {t(stepKey[step.key])}
                  <span class="sw-sr">
                    {step.state === "done" ? ` ${t("status.done")}` : step.state === "current" ? ` ${t("status.inProgress")}` : step.state === "failed" ? ` ${t("status.failedStep")}` : ""}
                  </span>
                </span>
              </li>
            )}
          </For>
        </ol>
      )}
    </Show>
  );
}
export function StatusCard(props: { status: ChangeStatus; onDismiss: () => void }) {
  const tn = () => tone(props.status);
  return (
    <div class="sw-statuscard" data-tone={tn()} data-step={props.status.step}>
      <div class="sw-statuscard__head">
        <span class="sw-statuscard__icon" aria-hidden="true">
          {tn() === "ok" ? <IconCheck size={13} /> : tn() === "danger" || tn() === "warning" ? <IconAlert size={18} /> : (props.status.step === "opened" || props.status.step === "closed" || props.status.step === "updated") ? <IconPullRequest size={18} /> : <span class="sw-pulse" />}
        </span>
        <div class="sw-statuscard__text">
          <p class="sw-statuscard__title">{t(statusKey[props.status.step], { number: props.status.pullRequest?.number ?? 0 })}</p>
          <Show when={props.status.sha}>
            <p class="sw-statuscard__sub sw-mono">{t("status.committed", { sha: props.status.sha!.slice(0, 7) })}</p>
          </Show>
        </div>
        <IconButton label={t("status.dismiss")} onClick={props.onDismiss}>
          <IconX size={16} />
        </IconButton>
      </div>
      <Stepper status={props.status} />
      <Show when={props.status.pullRequest || props.status.runUrl}>
        <div class="sw-statuscard__links">
          <Show when={props.status.pullRequest}>
            {(pr) => (
              <a href={pr().url} target="_blank" rel="noopener noreferrer">{t("status.viewPullRequest")}<IconExternal size={14} /></a>
            )}
          </Show>
          <Show when={props.status.runUrl}>
            {(url) => (
              <a href={url()} target="_blank" rel="noopener noreferrer">{t("status.viewRun")}<IconExternal size={14} /></a>
            )}
          </Show>
        </div>
      </Show>
    </div>
  );
}
