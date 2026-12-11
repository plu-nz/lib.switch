import { For, Show, createMemo, createSignal } from "solid-js";
import { TextField } from "@plunz/storybook";
import {
  FLAG_RE,
  MAX_DESCRIPTION_LENGTH,
  PROJECT_RE,
  type PanelChange,
  type PanelProject,
  type PanelState,
} from "../../contract.js";
import { DialogActions, Modal, SwitchButton } from "./components.js";
import { t } from "./i18n/index.js";
type Env = PanelState["environments"][string];
export interface DialogProps {
  onClose: () => void;
  /** Sends the change; resolves true when it succeeded and the dialog may close. */
  onSubmit: (change: PanelChange) => Promise<boolean>;
  busy: boolean;
}
const onOff = (on: boolean) => (on ? t("flag.on") : t("flag.off"));
export function ChangeDialog(
  props: DialogProps & { project: string; data: PanelProject; flag: string; environment: string; policy: Env; enabled: boolean },
) {
  const current = () => props.data.flags[props.flag]!.states[props.environment]!;
  const [enabled, setEnabled] = createSignal(props.enabled);
  const [rollout, setRollout] = createSignal(String(current().rollout));
  const [route, setRoute] = createSignal<"policy" | "pull_request" | "emergency_off">("policy");
  const rolloutValue = createMemo(() => (/^\d{1,3}$/.test(rollout().trim()) ? Number(rollout()) : NaN));
  const rolloutValid = () => Number.isInteger(rolloutValue()) && rolloutValue() >= 0 && rolloutValue() <= 100;
  const enabledChanged = () => enabled() !== current().enabled;
  const rolloutChanged = () => rolloutValid() && rolloutValue() !== current().rollout;
  const changed = () => enabledChanged() || rolloutChanged();
  const emergency = () =>
    props.policy.change === "pull_request" &&
    props.policy.emergency_off &&
    current().enabled &&
    !enabled() &&
    !rolloutChanged();
  const effectiveRoute = () => (route() === "emergency_off" && !emergency() ? "policy" : route());
  const submit = async (e: Event) => {
    e.preventDefault();
    if (!changed() || !rolloutValid() || props.busy) return;
    const change: PanelChange = {
      type: "set",
      project: props.project,
      sha: props.data.sha,
      environment: props.environment,
      flag: props.flag,
      ...(enabledChanged() ? { enabled: enabled() } : {}),
      ...(rolloutChanged() ? { rollout: rolloutValue() } : {}),
      ...(effectiveRoute() === "policy" ? {} : { route: effectiveRoute() as "pull_request" | "emergency_off" }),
    };
    if (await props.onSubmit(change)) props.onClose();
  };
  const name = `route-${props.flag}`;
  return (
    <Modal title={t("change.title", { flag: props.flag, environment: props.environment })} onClose={props.onClose}>
      <form class="sw-form" onSubmit={submit}>
        <p class="sw-summary">
          {t("change.summary", {
            project: props.project,
            environment: props.environment,
            flag: props.flag,
            from: `${onOff(current().enabled)} ${current().rollout}%`,
            to: `${onOff(enabled())} ${rolloutValid() ? rolloutValue() : "?"}%`,
          })}
        </p>
        <div class="sw-row">
          <span id="sw-enabled-label">{t("change.enabled")}</span>
          <SwitchButton on={enabled()} label={t("change.enabled")} onToggle={() => setEnabled(!enabled())} />
        </div>
        <TextField
          label={t("change.rollout")}
          inputmode="numeric"
          value={rollout()}
          onInput={(e) => setRollout(e.currentTarget.value)}
          error={rolloutValid() ? undefined : t("change.invalidRollout")}
        />
        <fieldset class="sw-radios">
          <legend>{t("change.route")}</legend>
          <Show
            when={props.policy.change === "direct"}
            fallback={
              <label>
                <input type="radio" name={name} checked={effectiveRoute() === "policy"} onChange={() => setRoute("policy")} />
                {t("change.routePullRequest")}
              </label>
            }
          >
            <label>
              <input type="radio" name={name} checked={effectiveRoute() === "policy"} onChange={() => setRoute("policy")} />
              {t("change.routeDirect")}
            </label>
            <label>
              <input type="radio" name={name} checked={effectiveRoute() === "pull_request"} onChange={() => setRoute("pull_request")} />
              {t("change.routePullRequest")}
            </label>
          </Show>
          <Show when={emergency()}>
            <label>
              <input type="radio" name={name} checked={effectiveRoute() === "emergency_off"} onChange={() => setRoute("emergency_off")} />
              {t("change.routeEmergency")}
            </label>
          </Show>
        </fieldset>
        <Show when={!changed()}>
          <p class="sw-hint">{t("change.noChange")}</p>
        </Show>
        <DialogActions confirm={t("change.confirm")} onCancel={props.onClose} disabled={!changed() || !rolloutValid() || props.busy} />
      </form>
    </Modal>
  );
}
export function CreateFlagDialog(props: DialogProps & { project: string; data: PanelProject }) {
  const [name, setName] = createSignal("");
  const [description, setDescription] = createSignal("");
  const [touched, setTouched] = createSignal(false);
  const [states, setStates] = createSignal<Record<string, boolean>>({});
  const nameOk = () => FLAG_RE.test(name()) && !(name() in props.data.flags);
  const descOk = () => description().trim().length >= 1 && description().length <= MAX_DESCRIPTION_LENGTH;
  const submit = async (e: Event) => {
    e.preventDefault();
    setTouched(true);
    if (!nameOk() || !descOk() || props.busy) return;
    const initial = Object.fromEntries(
      props.data.environments.filter((env) => states()[env]).map((env) => [env, { enabled: true }]),
    );
    const ok = await props.onSubmit({
      type: "create_flag",
      project: props.project,
      sha: props.data.sha,
      flag: name(),
      description: description().trim(),
      ...(Object.keys(initial).length ? { states: initial } : {}),
    });
    if (ok) props.onClose();
  };
  return (
    <Modal title={t("create.flagTitle", { project: props.project })} onClose={props.onClose}>
      <form class="sw-form" onSubmit={submit}>
        <TextField
          label={t("create.name")}
          hint={t("create.nameHint")}
          value={name()}
          autocapitalize="none"
          autocomplete="off"
          spellcheck={false}
          onInput={(e) => setName(e.currentTarget.value)}
          error={touched() && !nameOk() ? t("create.nameInvalid") : undefined}
        />
        <TextField
          label={t("create.description")}
          value={description()}
          maxlength={MAX_DESCRIPTION_LENGTH}
          onInput={(e) => setDescription(e.currentTarget.value)}
          error={touched() && !descOk() ? t("create.descriptionInvalid") : undefined}
        />
        <fieldset class="sw-radios">
          <legend>{t("create.initial")}</legend>
          <For each={props.data.environments}>
            {(env) => (
              <div class="sw-row">
                <span>{env}</span>
                <SwitchButton
                  on={!!states()[env]}
                  label={`${env}: ${onOff(!!states()[env])}`}
                  onToggle={() => setStates({ ...states(), [env]: !states()[env] })}
                />
              </div>
            )}
          </For>
        </fieldset>
        <DialogActions confirm={t("create.submit")} onCancel={props.onClose} disabled={props.busy} />
      </form>
    </Modal>
  );
}
export function DescribeDialog(props: DialogProps & { project: string; data: PanelProject; flag: string }) {
  const [description, setDescription] = createSignal(props.data.flags[props.flag]!.description);
  const ok = () => description().trim().length >= 1 && description().length <= MAX_DESCRIPTION_LENGTH;
  const same = () => description().trim() === props.data.flags[props.flag]!.description;
  const submit = async (e: Event) => {
    e.preventDefault();
    if (!ok() || same() || props.busy) return;
    const done = await props.onSubmit({
      type: "describe_flag",
      project: props.project,
      sha: props.data.sha,
      flag: props.flag,
      description: description().trim(),
    });
    if (done) props.onClose();
  };
  return (
    <Modal title={t("describe.title", { flag: props.flag })} onClose={props.onClose}>
      <form class="sw-form" onSubmit={submit}>
        <TextField
          label={t("create.description")}
          value={description()}
          maxlength={MAX_DESCRIPTION_LENGTH}
          onInput={(e) => setDescription(e.currentTarget.value)}
          error={ok() ? undefined : t("create.descriptionInvalid")}
        />
        <DialogActions confirm={t("describe.submit")} onCancel={props.onClose} disabled={!ok() || same() || props.busy} />
      </form>
    </Modal>
  );
}
export function DeleteDialog(props: DialogProps & { project: string; data: PanelProject; flag: string }) {
  const [typed, setTyped] = createSignal("");
  const on = () => props.data.environments.filter((env) => props.data.flags[props.flag]!.states[env]!.enabled);
  const submit = async (e: Event) => {
    e.preventDefault();
    if (on().length > 0 || typed() !== props.flag || props.busy) return;
    const done = await props.onSubmit({ type: "delete_flag", project: props.project, sha: props.data.sha, flag: props.flag });
    if (done) props.onClose();
  };
  return (
    <Modal title={t("delete.title", { flag: props.flag })} onClose={props.onClose}>
      <form class="sw-form" onSubmit={submit}>
        <Show
          when={on().length === 0}
          fallback={<p class="sw-error" role="alert">{t("delete.blocked", { environments: on().join(", ") })}</p>}
        >
          <p>{t("delete.warn", { project: props.project })}</p>
          <TextField
            label={t("delete.typeName", { flag: props.flag })}
            value={typed()}
            autocomplete="off"
            autocapitalize="none"
            spellcheck={false}
            onInput={(e) => setTyped(e.currentTarget.value)}
          />
        </Show>
        <DialogActions
          confirm={t("delete.submit")}
          onCancel={props.onClose}
          danger
          disabled={on().length > 0 || typed() !== props.flag || props.busy}
        />
      </form>
    </Modal>
  );
}
export function CreateProjectDialog(props: DialogProps & { existing: string[] }) {
  const [name, setName] = createSignal("");
  const [touched, setTouched] = createSignal(false);
  const ok = () => PROJECT_RE.test(name()) && !props.existing.includes(name());
  const submit = async (e: Event) => {
    e.preventDefault();
    setTouched(true);
    if (!ok() || props.busy) return;
    if (await props.onSubmit({ type: "create_project", project: name() })) props.onClose();
  };
  return (
    <Modal title={t("create.projectTitle")} onClose={props.onClose}>
      <form class="sw-form" onSubmit={submit}>
        <TextField
          label={t("create.projectName")}
          hint={t("create.projectHint")}
          value={name()}
          autocomplete="off"
          autocapitalize="none"
          spellcheck={false}
          onInput={(e) => setName(e.currentTarget.value)}
          error={touched() && !ok() ? t("create.projectInvalid") : undefined}
        />
        <DialogActions confirm={t("create.projectSubmit")} onCancel={props.onClose} disabled={props.busy} />
      </form>
    </Modal>
  );
}
export function FallbackDialog(props: { onAccept: () => void; onClose: () => void }) {
  return (
    <Modal title={t("fallback.title")} onClose={props.onClose}>
      <form
        class="sw-form"
        onSubmit={(e) => {
          e.preventDefault();
          props.onAccept();
        }}
      >
        <p>{t("fallback.body")}</p>
        <DialogActions confirm={t("fallback.submit")} onCancel={props.onClose} />
      </form>
    </Modal>
  );
}
