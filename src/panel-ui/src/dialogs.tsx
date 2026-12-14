import { For, Show, createMemo, createSignal, createUniqueId } from "solid-js";
import type { JSX } from "@solidjs/web";
import {
  FLAG_RE,
  MAX_DESCRIPTION_LENGTH,
  PROJECT_RE,
  type PanelChange,
  type PanelPullPreview,
  type PanelPullRequest,
  type PanelProject,
  type PanelState,
} from "../../contract.js";
import { Alert, Toggle } from "@plunz/storybook";
import { DialogActions, Field, Modal, PolicyBadge } from "./components.js";
import { t } from "./i18n/index.js";
import { isSerious } from "./filters.js";
import { isRealDate } from "../../flags/lifecycle.js";
import { IconAlert, IconCommit, IconPower, IconPullRequest } from "./icons.js";
import { RuleFields, VariantEditor, createRuleForm, parseTargets, parseVariants, parseWeights, variantNames, type VariantRow } from "./variant-fields.js";
import { ruleText } from "./variants.js";
type Env = PanelState["environments"][string];
export interface DialogProps {
  onClose: () => void;
  /** Sends the change; resolves true when it succeeded and the dialog may close. */
  onSubmit: (change: PanelChange) => Promise<boolean>;
  busy: boolean;
}
const onOff = (on: boolean) => (on ? t("flag.on") : t("flag.off"));
function RouteOption(props: {
  name: string;
  checked: boolean;
  title: string;
  detail: string;
  icon: JSX.Element;
  danger?: boolean;
  onSelect: () => void;
}) {
  return (
    <label class="sw-route" data-checked={props.checked ? "true" : "false"} data-danger={props.danger ? "true" : undefined}>
      <input type="radio" name={props.name} checked={props.checked} onChange={() => props.onSelect()} />
      <span class="sw-route__text">
        <span class="sw-route__title">{props.icon}{props.title}</span>
        <span class="sw-route__detail">{props.detail}</span>
      </span>
    </label>
  );
}
type Lifetime = "" | "temporary" | "permanent";
/** `lifetime` and `expires` of a flag. `expires` only applies to a temporary flag. */
function LifecycleFields(props: {
  lifetime: Lifetime;
  onLifetime: (v: Lifetime) => void;
  expires: string;
  onExpires: (v: string) => void;
  error?: string | undefined;
}) {
  const selectId = createUniqueId();
  const dateId = createUniqueId();
  return (
    <>
      <div class="sw-field">
        <label for={selectId} class="sw-field__label">{t("lifetime.label")}</label>
        <select id={selectId} class="sw-select" value={props.lifetime} onChange={(e) => props.onLifetime(e.currentTarget.value as Lifetime)}>
          <option value="" selected={props.lifetime === ""}>{t("lifetime.none")}</option>
          <option value="temporary" selected={props.lifetime === "temporary"}>{t("lifetime.temporary")}</option>
          <option value="permanent" selected={props.lifetime === "permanent"}>{t("lifetime.permanent")}</option>
        </select>
      </div>
      <Show when={props.lifetime === "temporary"}>
        <div class="sw-field">
          <label for={dateId} class="sw-field__label">{t("lifetime.expires")}</label>
          <div class="sw-field__control">
            <input
              id={dateId}
              type="date"
              class="sw-input"
              value={props.expires}
              aria-invalid={props.error ? "true" : undefined}
              aria-describedby={`${dateId}-note`}
              onInput={(e) => props.onExpires(e.currentTarget.value)}
            />
          </div>
          <Show when={props.error} fallback={<p id={`${dateId}-note`} class="sw-field__hint">{t("lifetime.expiresHint")}</p>}>
            <p id={`${dateId}-note`} class="sw-field__error"><IconAlert size={16} />{props.error}</p>
          </Show>
        </div>
      </Show>
    </>
  );
}
/** An empty date is fine (no expiry); anything else must be a real calendar date. */
const expiresOk = (lifetime: Lifetime, expires: string): boolean => lifetime !== "temporary" || expires === "" || isRealDate(expires);
export function ChangeDialog(
  props: DialogProps & { project: string; data: PanelProject; flag: string; environment: string; policy: Env; enabled: boolean },
) {
  const flagInfo = () => props.data.flags[props.flag]!;
  const current = () => flagInfo().states[props.environment]!;
  const multi = () => flagInfo().type !== undefined;
  const form = createRuleForm(flagInfo(), current());
  const names = () => variantNames(flagInfo());
  const weights = () => parseWeights(form, names());
  const targets = () => parseTargets(form, names());
  // What the rule would be, in the shapes the API takes.
  const nextServe = () => (form.mode() === "serve" ? form.serve() : undefined);
  const nextSplit = () => (form.mode() === "split" ? weights().split : undefined);
  const ruleChanged = () =>
    multi() &&
    (form.mode() === "serve"
      ? current().serve !== form.serve()
      : current().split === undefined || JSON.stringify(Object.entries(current().split ?? {}).sort()) !== JSON.stringify(Object.entries(nextSplit() ?? {}).sort()));
  const targetsChanged = () =>
    multi() && JSON.stringify(Object.entries(current().targets ?? {}).sort()) !== JSON.stringify(Object.entries(targets().targets).sort());
  const ruleValid = () => !multi() || ((form.mode() === "serve" || nextSplit() !== undefined) && targets().problem === undefined);
  const [enabled, setEnabled] = createSignal(props.enabled);
  const [rollout, setRollout] = createSignal(String(current().rollout));
  const [route, setRoute] = createSignal<"policy" | "pull_request" | "emergency_off">("policy");
  const rolloutValue = createMemo(() => (/^\d{1,3}$/.test(rollout().trim()) ? Number(rollout()) : NaN));
  const rolloutValid = () => multi() || (Number.isInteger(rolloutValue()) && rolloutValue() >= 0 && rolloutValue() <= 100);
  const enabledChanged = () => enabled() !== current().enabled;
  const rolloutChanged = () => !multi() && rolloutValid() && rolloutValue() !== current().rollout;
  const variantChanged = () => (ruleChanged() || targetsChanged()) && ruleValid();
  const changed = () => enabledChanged() || rolloutChanged() || variantChanged();
  const emergency = () =>
    props.policy.change === "pull_request" &&
    props.policy.emergency_off &&
    current().enabled &&
    !enabled() &&
    !rolloutChanged() &&
    !variantChanged();
  const effectiveRoute = () => (route() === "emergency_off" && !emergency() ? "policy" : route());
  const confirm = () =>
    effectiveRoute() === "emergency_off"
      ? t("change.confirmEmergency")
      : effectiveRoute() === "pull_request" || props.policy.change === "pull_request"
        ? t("change.confirmPullRequest")
        : t("change.confirmDirect");
  const submit = async (e: Event) => {
    e.preventDefault();
    if (!changed() || !rolloutValid() || !ruleValid() || props.busy) return;
    const change: PanelChange = {
      type: "set",
      project: props.project,
      sha: props.data.sha,
      environment: props.environment,
      flag: props.flag,
      ...(enabledChanged() ? { enabled: enabled() } : {}),
      ...(rolloutChanged() ? { rollout: rolloutValue() } : {}),
      ...(variantChanged() && ruleChanged() && form.mode() === "serve" ? { serve: form.serve() } : {}),
      ...(variantChanged() && ruleChanged() && form.mode() === "split" && nextSplit() ? { split: nextSplit()! } : {}),
      ...(variantChanged() && targetsChanged() ? { targets: targets().targets } : {}),
      ...(effectiveRoute() === "policy" ? {} : { route: effectiveRoute() as "pull_request" | "emergency_off" }),
    };
    if (await props.onSubmit(change)) props.onClose();
  };
  const name = `route-${props.flag}`;
  const stateName = `state-${props.flag}`;
  return (
    <Modal
      title={t("change.title", { flag: props.flag, environment: props.environment })}
      description={
        <span class="sw-dialog__env">
          <span class="sw-mono">{props.environment}</span>
          <PolicyBadge policy={props.policy.change} />
        </span>
      }
      onClose={props.onClose}
    >
      <form class="sw-form" onSubmit={submit}>
        <p class="sw-summary sw-mono">
          {t("change.summary", {
            project: props.project,
            environment: props.environment,
            flag: props.flag,
            from: multi() ? `${onOff(current().enabled)} ${ruleText(current())}` : `${onOff(current().enabled)} ${current().rollout}%`,
            to: multi()
              ? `${onOff(enabled())} ${form.mode() === "serve" ? form.serve() : nextSplit() ? ruleText({ enabled: true, rollout: 100, split: nextSplit()! }) : "?"}`
              : `${onOff(enabled())} ${rolloutValid() ? rolloutValue() : "?"}%`,
          })}
        </p>
        <fieldset class="sw-fieldset">
          <legend>{t("change.state")}</legend>
          <div class="sw-seg">
            <For each={[true, false]}>
              {(v) => (
                <label class="sw-seg__item" data-checked={enabled() === v ? "true" : "false"} data-on={v ? "true" : "false"}>
                  <input type="radio" name={stateName} checked={enabled() === v} onChange={() => setEnabled(v)} />
                  <span class="sw-seg__dot" aria-hidden="true" />
                  {onOff(v)}
                </label>
              )}
            </For>
          </div>
        </fieldset>
        <Show
          when={multi()}
          fallback={
            <Field
              label={t("change.rollout")}
              hint={t("change.rolloutHint")}
              mono
              suffix="%"
              inputmode="numeric"
              value={rollout()}
              onInput={setRollout}
              error={rolloutValid() ? undefined : t("change.invalidRollout")}
            />
          }
        >
          <RuleFields
            flag={flagInfo()}
            form={form}
            weightsError={form.mode() === "split" && nextSplit() === undefined ? t("variant.weightsInvalid", { total: weights().total }) : undefined}
            targetsError={targets().problem}
          />
        </Show>
        <Show
          when={changed()}
          fallback={
            <Alert icon title={t("change.noChange")}>{t("change.noChangeDetail")}</Alert>
          }
        >
          <fieldset class="sw-fieldset">
            <legend>{t("change.route")}</legend>
            <div class="sw-routes">
              <Show
                when={props.policy.change === "direct"}
                fallback={
                  <RouteOption
                    name={name}
                    checked={effectiveRoute() === "policy"}
                    title={t("change.routePullRequest")}
                    detail={t("change.routePullRequestDetail")}
                    icon={<IconPullRequest size={15} />}
                    onSelect={() => setRoute("policy")}
                  />
                }
              >
                <RouteOption
                  name={name}
                  checked={effectiveRoute() === "policy"}
                  title={t("change.routeDirect")}
                  detail={t("change.routeDirectDetail")}
                  icon={<IconCommit size={15} />}
                  onSelect={() => setRoute("policy")}
                />
                <RouteOption
                  name={name}
                  checked={effectiveRoute() === "pull_request"}
                  title={t("change.routePullRequest")}
                  detail={t("change.routePullRequestDetail")}
                  icon={<IconPullRequest size={15} />}
                  onSelect={() => setRoute("pull_request")}
                />
              </Show>
              <Show when={emergency()}>
                <RouteOption
                  name={name}
                  danger
                  checked={effectiveRoute() === "emergency_off"}
                  title={t("change.routeEmergency")}
                  detail={t("change.routeEmergencyDetail", { environment: props.environment })}
                  icon={<IconPower size={15} />}
                  onSelect={() => setRoute("emergency_off")}
                />
              </Show>
            </div>
          </fieldset>
        </Show>
        <DialogActions
          confirm={confirm()}
          onCancel={props.onClose}
          danger={effectiveRoute() === "emergency_off"}
          disabled={!changed() || !rolloutValid() || !ruleValid() || props.busy}
        />
      </form>
    </Modal>
  );
}
export function CreateFlagDialog(props: DialogProps & { project: string; projects: Record<string, PanelProject> }) {
  const [project, setProject] = createSignal(props.project);
  const data = () => props.projects[project()]!;
  const [name, setName] = createSignal("");
  const [description, setDescription] = createSignal("");
  const [touched, setTouched] = createSignal(false);
  const [states, setStates] = createSignal<Record<string, boolean>>({});
  const [lifetime, setLifetime] = createSignal<Lifetime>("");
  const [expires, setExpires] = createSignal("");
  const [flagType, setFlagType] = createSignal<"boolean" | "string" | "number">("boolean");
  const [rows, setRows] = createSignal<VariantRow[]>([{ name: "", value: "" }, { name: "", value: "" }]);
  const [off, setOff] = createSignal("");
  const variants = () => (flagType() === "boolean" ? undefined : parseVariants(flagType() as "string" | "number", rows()));
  const offName = () => (off() in (variants() ?? {}) ? off() : Object.keys(variants() ?? {})[0] ?? "");
  const variantsOk = () => flagType() === "boolean" || variants() !== undefined;
  const typeId = createUniqueId();
  const names = () => Object.keys(props.projects).sort();
  const nameOk = () => FLAG_RE.test(name()) && !(name() in data().flags);
  const descOk = () => description().trim().length >= 1 && description().length <= MAX_DESCRIPTION_LENGTH;
  const submit = async (e: Event) => {
    e.preventDefault();
    setTouched(true);
    if (!nameOk() || !descOk() || !expiresOk(lifetime(), expires()) || !variantsOk() || props.busy) return;
    const initial = Object.fromEntries(
      data()
        .environments.filter((env) => states()[env])
        .map((env) => [env, flagType() === "boolean" ? { enabled: true } : { enabled: true, serve: offName() }]),
    );
    const ok = await props.onSubmit({
      type: "create_flag",
      project: project(),
      sha: data().sha,
      flag: name(),
      description: description().trim(),
      ...(lifetime() === "" ? {} : { lifetime: lifetime() as "temporary" | "permanent" }),
      ...(lifetime() === "temporary" && expires() !== "" ? { expires: expires() } : {}),
      ...(flagType() === "boolean" ? {} : { flagType: flagType() as "string" | "number", variants: variants()!, off: offName() }),
      ...(Object.keys(initial).length ? { states: initial } : {}),
    });
    if (ok) props.onClose();
  };
  return (
    <Modal title={t("create.flagTitle", { project: project() })} onClose={props.onClose}>
      <form class="sw-form" onSubmit={submit}>
        <Show when={names().length > 1}>
          <div class="sw-field">
            <label for="sw-new-flag-project" class="sw-field__label">{t("toolbar.project")}</label>
            <select id="sw-new-flag-project" class="sw-select" value={project()} onChange={(e) => (setProject(e.currentTarget.value), setStates({}))}>
              <For each={names()}>{(p) => <option value={p} selected={p === project()}>{p}</option>}</For>
            </select>
          </div>
        </Show>
        <Field
          label={t("create.name")}
          hint={t("create.nameHint")}
          mono
          value={name()}
          onInput={setName}
          error={touched() && !nameOk() ? t("create.nameInvalid") : undefined}
        />
        <Field
          label={t("create.description")}
          value={description()}
          maxlength={MAX_DESCRIPTION_LENGTH}
          onInput={setDescription}
          error={touched() && !descOk() ? t("create.descriptionInvalid") : undefined}
        />
        <LifecycleFields
          lifetime={lifetime()}
          onLifetime={setLifetime}
          expires={expires()}
          onExpires={setExpires}
          error={touched() && !expiresOk(lifetime(), expires()) ? t("lifetime.expiresInvalid") : undefined}
        />
        <div class="sw-field">
          <label for={typeId} class="sw-field__label">{t("create.type")}</label>
          <select id={typeId} class="sw-select" value={flagType()} onChange={(e) => setFlagType(e.currentTarget.value as "boolean" | "string" | "number")}>
            <option value="boolean" selected={flagType() === "boolean"}>{t("create.typeBoolean")}</option>
            <option value="string" selected={flagType() === "string"}>{t("create.typeString")}</option>
            <option value="number" selected={flagType() === "number"}>{t("create.typeNumber")}</option>
          </select>
        </div>
        <Show when={flagType() !== "boolean"}>
          <VariantEditor
            type={flagType() as "string" | "number"}
            rows={rows()}
            onRows={setRows}
            off={offName()}
            onOff={setOff}
            error={touched() && !variantsOk() ? t("create.variantsInvalid") : undefined}
          />
        </Show>
        <fieldset class="sw-fieldset">
          <legend>{t("create.initial")}</legend>
          <div class="sw-initial">
            <For each={data().environments}>
              {(env) => (
                <div class="sw-row">
                  <span class="sw-mono">{env}</span>
                  <Toggle
                    checked={!!states()[env]}
                    label={`${env}: ${onOff(!!states()[env])}`}
                    stateLabel={onOff(!!states()[env])}
                    onChange={() => setStates({ ...states(), [env]: !states()[env] })}
                  />
                </div>
              )}
            </For>
          </div>
        </fieldset>
        <DialogActions confirm={t("create.submit")} onCancel={props.onClose} disabled={props.busy} />
      </form>
    </Modal>
  );
}
export function DescribeDialog(props: DialogProps & { project: string; data: PanelProject; flag: string }) {
  const current = () => props.data.flags[props.flag]!;
  const [description, setDescription] = createSignal(current().description);
  const [lifetime, setLifetime] = createSignal<Lifetime>(current().lifetime ?? "");
  const [expires, setExpires] = createSignal(current().expires ?? "");
  const ok = () => description().trim().length >= 1 && description().length <= MAX_DESCRIPTION_LENGTH && expiresOk(lifetime(), expires());
  // What would be sent for lifetime and expires: undefined leaves the field alone, null removes it.
  const nextLifetime = (): "temporary" | "permanent" | null => (lifetime() === "" ? null : lifetime() === "temporary" ? "temporary" : "permanent");
  const nextExpires = () => (lifetime() === "temporary" && expires() !== "" ? expires() : null);
  const lifetimeChanged = () => nextLifetime() !== (current().lifetime ?? null);
  const expiresChanged = () => nextExpires() !== (current().expires ?? null);
  const same = () => description().trim() === current().description && !lifetimeChanged() && !expiresChanged();
  const submit = async (e: Event) => {
    e.preventDefault();
    if (!ok() || same() || props.busy) return;
    const done = await props.onSubmit({
      type: "describe_flag",
      project: props.project,
      sha: props.data.sha,
      flag: props.flag,
      description: description().trim(),
      ...(lifetimeChanged() ? { lifetime: nextLifetime() } : {}),
      ...(expiresChanged() ? { expires: nextExpires() } : {}),
    });
    if (done) props.onClose();
  };
  return (
    <Modal
      title={t("describe.title", { flag: props.flag })}
      description={<span class="sw-mono">{props.project}/{props.flag}</span>}
      onClose={props.onClose}
    >
      <form class="sw-form" onSubmit={submit}>
        <Field
          label={t("create.description")}
          value={description()}
          maxlength={MAX_DESCRIPTION_LENGTH}
          onInput={setDescription}
          error={description().trim().length >= 1 && description().length <= MAX_DESCRIPTION_LENGTH ? undefined : t("create.descriptionInvalid")}
        />
        <LifecycleFields
          lifetime={lifetime()}
          onLifetime={setLifetime}
          expires={expires()}
          onExpires={setExpires}
          error={expiresOk(lifetime(), expires()) ? undefined : t("lifetime.expiresInvalid")}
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
    <Modal title={t("delete.title", { flag: props.flag })} danger onClose={props.onClose}>
      <form class="sw-form" onSubmit={submit}>
        <Show
          when={on().length === 0}
          fallback={<p class="sw-blocked" role="alert">{t("delete.blocked", { environments: on().join(", ") })}</p>}
        >
          <p>{t("delete.warn", { project: props.project })}</p>
          <Field label={t("delete.typeName", { flag: props.flag })} mono value={typed()} onInput={setTyped} />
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
        <Alert icon="pull-request" title={t("create.projectNotice")} />
        <Field
          label={t("create.projectName")}
          hint={t("create.projectHint")}
          mono
          value={name()}
          onInput={setName}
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
        <p class="sw-hint">{t("fallback.untouched")}</p>
        <DialogActions confirm={t("fallback.submit")} onCancel={props.onClose} />
      </form>
    </Modal>
  );
}
/** Confirms accepting, discarding or updating a pull request, naming what it changes (production gets a warning). */
export function PullDialog(
  props: {
    action: "accept" | "discard" | "update";
    pr: PanelPullRequest;
    environments: PanelState["environments"];
    load: () => Promise<PanelPullPreview>;
    onConfirm: () => Promise<void>;
    onClose: () => void;
    busy: boolean;
  },
) {
  const [preview, setPreview] = createSignal<PanelPullPreview | undefined>(undefined);
  const [failed, setFailed] = createSignal<string | undefined>(undefined);
  props.load().then(setPreview, () => setFailed(t("pull.loadFailed")));
  const serious = () => (preview()?.environments ?? []).filter((env) => isSerious(props.environments, env));
  const title = () =>
    t(props.action === "accept" ? "pull.acceptTitle" : props.action === "discard" ? "pull.discardTitle" : "pull.updateTitle", {
      number: props.pr.number,
    });
  const submit = async (e: Event) => {
    e.preventDefault();
    if (props.busy || (!preview() && props.action !== "discard")) return;
    await props.onConfirm();
  };
  return (
    <Modal
      title={title()}
      description={<span>{props.pr.title}</span>}
      danger={props.action === "discard"}
      onClose={props.onClose}
    >
      <form class="sw-form" onSubmit={submit}>
        <Show when={preview()} fallback={<p class="sw-hint" role="status">{failed() ?? t("pull.loading")}</p>}>
          {(p) => (
            <p>
              {p().environments.length > 0
                ? t(props.action === "discard" ? "pull.discardEnvironments" : "pull.environments", { environments: p().environments.join(", ") })
                : t("pull.noEnvironments")}
            </p>
          )}
        </Show>
        <Show when={props.action !== "discard" && serious().length > 0}>
          <Alert tone="warning" icon title={t("pull.productionTitle")}>
            {t("pull.productionBody", { environments: serious().join(", ") })}
          </Alert>
        </Show>
        <Show when={props.action === "accept" && (preview()?.mergeable === false || props.pr.conflicting)}>
          <p class="sw-hint">{t("pull.willUpdate")}</p>
        </Show>
        <p class="sw-hint">{t(props.action === "accept" ? "pull.acceptBody" : props.action === "discard" ? "pull.discardBody" : "pull.updateBody")}</p>
        <DialogActions
          confirm={t(props.action === "accept" ? "pull.acceptSubmit" : props.action === "discard" ? "pull.discardSubmit" : "pull.updateSubmit")}
          onCancel={props.onClose}
          danger={props.action === "discard"}
          disabled={props.busy || (props.action !== "discard" && !preview())}
        />
      </form>
    </Modal>
  );
}
