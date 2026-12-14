import { For, Show, createSignal, createUniqueId } from "solid-js";
import type { PanelFlag, PanelFlagState, PanelProject, PanelState } from "../../contract.js";
import { SwitchButton } from "./components.js";
import type { Dialog } from "./dialog-types.js";
import { t } from "./i18n/index.js";
import { IconMore, IconPencil, IconPlus, IconShield, IconTrash } from "./icons.js";
import { isSerious, type ProjectView } from "./filters.js";
import { Button } from "@plunz/storybook";
import { flagsCount, keysCount } from "./format.js";
import type { Store } from "./store.js";
import { VariantSummary, ruleText, targetsCount } from "./variants.js";
export function RolloutMeter(props: { value: number }) {
  return (
    <svg class="sw-meter" aria-hidden="true" viewBox="0 0 100 4" preserveAspectRatio="none">
      <rect class="sw-meter__track" width="100" height="4" />
      <rect class="sw-meter__fill" width={props.value} height="4" />
    </svg>
  );
}
function EnvCell(props: {
  flag: string;
  env: string;
  state: PanelFlagState;
  serious: boolean;
  canPush: boolean;
  enabledActions: boolean;
  open: (d: Dialog) => void;
  project: string;
  /** A multivariate flag: the cell shows the rule instead of the rollout. */
  multivariate?: boolean;
}) {
  const effective = () => (props.state.enabled ? props.state.rollout : 0);
  const target = (enabled: boolean): Dialog => ({ kind: "change", project: props.project, flag: props.flag, environment: props.env, enabled });
  return (
    <li class="sw-env" data-serious={props.serious ? "true" : undefined}>
      <div class="sw-env__row">
        <span class="sw-env__name">
          <Show when={props.serious}>
            <IconShield size={13} />
          </Show>
          {props.env}
        </span>
        <Show
          when={props.canPush}
          fallback={
            <span class="sw-env__readonly">
              <Show when={!props.multivariate} fallback={<span class="sw-env__pct sw-mono">{ruleText(props.state)}</span>}>
                <RolloutMeter value={effective()} />
                <span class="sw-env__pct">{props.state.rollout}%</span>
              </Show>
              <span class="sw-env__state" data-on={props.state.enabled ? "true" : "false"}>
                {props.state.enabled ? t("flag.on") : t("flag.off")}
              </span>
            </span>
          }
        >
          <button
            type="button"
            class="sw-pct"
            data-on={props.state.enabled ? "true" : "false"}
            data-variant={props.multivariate ? "true" : undefined}
            disabled={!props.enabledActions}
            title={props.multivariate ? t("flag.variantRule", { rule: ruleText(props.state) }) : t("flag.rollout", { percent: props.state.rollout })}
            aria-label={`${t("flag.change")} ${props.flag} / ${props.env} (${props.multivariate ? ruleText(props.state) : `${props.state.rollout}%`})`}
            onClick={() => props.open(target(props.state.enabled))}
          >
            <Show when={!props.multivariate} fallback={<span class="sw-pct__value">{ruleText(props.state)}</span>}>
              <RolloutMeter value={effective()} />
              <span class="sw-pct__value">{props.state.rollout}%</span>
            </Show>
          </button>
          <SwitchButton
            on={props.state.enabled}
            label={`${props.flag} / ${props.env}: ${props.state.enabled ? t("flag.on") : t("flag.off")}`}
            disabled={!props.enabledActions}
            onToggle={() => props.open(target(!props.state.enabled))}
          />
        </Show>
      </div>
      <Show when={targetsCount(props.state) > 0}>
        <div class="sw-env__meta">
          <span class="sw-chip" title={t("flag.targets", { count: targetsCount(props.state) })}>{t("chip.targets", { count: targetsCount(props.state) })}</span>
        </div>
      </Show>
      <Show when={props.state.allow || props.state.deny || props.state.allowSegments || props.state.denySegments}>
        <div class="sw-env__meta">
          <Show when={props.state.allow}>
            <span class="sw-chip" title={t("flag.allow", { count: props.state.allow! })}>{t("chip.allow", { count: props.state.allow! })}</span>
          </Show>
          <Show when={props.state.deny}>
            <span class="sw-chip" title={t("flag.deny", { count: props.state.deny! })}>{t("chip.deny", { count: props.state.deny! })}</span>
          </Show>
          <For each={props.state.allowSegments ?? []}>
            {(name) => <span class="sw-chip" title={t("flag.segmentAllow", { name })}>{`@${name}`}</span>}
          </For>
          <For each={props.state.denySegments ?? []}>
            {(name) => <span class="sw-chip" title={t("flag.segmentDeny", { name })}>{`@${name}`}</span>}
          </For>
        </div>
      </Show>
    </li>
  );
}
/** Edit and delete live in a menu: `menu`/`menuitem`, arrow keys, Escape returns focus to the button. */
function OverflowMenu(props: { flag: string; disabled: boolean; open: (d: "describe" | "delete") => void }) {
  const [shown, setShown] = createSignal(false);
  const menuId = createUniqueId();
  let wrap!: HTMLDivElement;
  let trigger!: HTMLButtonElement;
  const items = () => [...wrap.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  const close = (refocus: boolean) => {
    setShown(false);
    if (refocus) trigger.focus();
  };
  const show = () => {
    setShown(true);
    queueMicrotask(() => items()[0]?.focus());
  };
  const move = (delta: number) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    list[(at + delta + list.length) % list.length]?.focus();
  };
  return (
    <div
      ref={wrap}
      class="sw-menu"
      onFocusOut={(e) => {
        if (!wrap.contains(e.relatedTarget as Node | null)) setShown(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && shown()) {
          e.preventDefault();
          close(true);
        } else if (e.key === "ArrowDown" && shown()) {
          e.preventDefault();
          move(1);
        } else if (e.key === "ArrowUp" && shown()) {
          e.preventDefault();
          move(-1);
        } else if (e.key === "Tab" && shown()) setShown(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        class="sw-iconbtn"
        aria-label={t("flag.actions", { flag: props.flag })}
        title={t("flag.actions", { flag: props.flag })}
        aria-haspopup="menu"
        aria-expanded={shown() ? "true" : "false"}
        aria-controls={shown() ? menuId : undefined}
        disabled={props.disabled}
        onClick={() => (shown() ? close(false) : show())}
      >
        <IconMore size={18} />
      </button>
      <Show when={shown()}>
        <div id={menuId} role="menu" class="sw-menu__list" aria-label={t("flag.actions", { flag: props.flag })}>
          <button type="button" role="menuitem" class="sw-menu__item" onClick={() => (close(false), props.open("describe"))}>
            <IconPencil size={16} />
            {t("flag.edit")}
          </button>
          <button type="button" role="menuitem" class="sw-menu__item" data-danger="true" onClick={() => (close(false), props.open("delete"))}>
            <IconTrash size={16} />
            {t("flag.delete")}
          </button>
        </div>
      </Show>
    </div>
  );
}
/** Lifetime, expiry and findings of a flag, as badges under its description. */
export function LifecycleBadges(props: { flag: PanelFlag }) {
  return (
    <Show when={props.flag.lifetime || props.flag.findings.length > 0}>
      <p class="sw-flag__badges">
        <Show when={props.flag.lifetime}>
          <span class="sw-badge" data-lifetime={props.flag.lifetime}>
            {props.flag.lifetime === "permanent"
              ? t("badge.permanent")
              : props.flag.expires
                ? t("badge.temporaryUntil", { date: props.flag.expires })
                : t("badge.temporary")}
          </span>
        </Show>
        <Show when={props.flag.findings.includes("expired")}>
          <span class="sw-badge" data-finding="expired">{t("badge.expired")}</span>
        </Show>
        <Show when={props.flag.findings.includes("ready_to_remove")}>
          <span class="sw-badge" data-finding="ready_to_remove">{t("badge.readyToRemove")}</span>
        </Show>
      </p>
    </Show>
  );
}
/** The named segments of a project, read only: they are edited in YAML. */
export function SegmentsList(props: { segments: NonNullable<PanelProject["segments"]> }) {
  return (
    <div class="sw-segments">
      <p class="sw-hint">{t("segments.title")}</p>
      <ul class="sw-segments__list">
        <For each={Object.keys(props.segments).sort()}>
          {(name) => (
            <li class="sw-segments__item" title={props.segments[name]!.description}>
              <span class="sw-chip">{`@${name}`}</span>
              <span class="sw-hint">{keysCount(props.segments[name]!.keys)}</span>
              <Show when={!props.segments[name]!.used}>
                <span class="sw-hint">{t("segments.unused")}</span>
              </Show>
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}
function FlagRow(props: { store: Store; state: PanelState; project: string; flag: string; open: (d: Dialog) => void }) {
  const data = () => props.state.projects[props.project]!;
  const info = () => data().flags[props.flag]!;
  const can = () => props.state.canPush && !props.store.busy();
  return (
    <li class="sw-flag">
      <div class="sw-flag__main">
        <h3 class="sw-flag__name">{props.flag}</h3>
        <p class="sw-flag__desc">{info().description}</p>
        <LifecycleBadges flag={info()} />
        <VariantSummary flag={info()} />
      </div>
      <ul class="sw-envs">
        <For each={data().environments}>
          {(env) => (
            <EnvCell
              project={props.project}
              flag={props.flag}
              env={env}
              state={info().states[env]!}
              serious={isSerious(props.state.environments, env)}
              multivariate={info().type !== undefined}
              canPush={props.state.canPush}
              enabledActions={can()}
              open={props.open}
            />
          )}
        </For>
      </ul>
      <div class="sw-flag__menu">
        <Show when={props.state.canPush}>
          <OverflowMenu
            flag={props.flag}
            disabled={props.store.busy()}
            open={(kind) => props.open({ kind, project: props.project, flag: props.flag })}
          />
        </Show>
      </div>
    </li>
  );
}
export function ProjectSection(props: {
  store: Store;
  state: PanelState;
  view: ProjectView;
  open: (d: Dialog) => void;
}) {
  const id = () => `p-${props.view.project}`;
  const environments = () => props.state.projects[props.view.project]!.environments;
  return (
    <section class="sw-project" aria-labelledby={id()}>
      <div class="sw-project__head">
        <h2 id={id()} class="sw-project__name">{props.view.project}</h2>
        <span class="sw-hint">
          {props.view.flags.length === props.view.total
            ? flagsCount(props.view.total)
            : t("project.flagsOf", { count: props.view.flags.length, total: props.view.total })}
        </span>
      </div>
      <Show when={props.state.projects[props.view.project]!.segments}>{(segments) => <SegmentsList segments={segments()} />}</Show>
      <div class="sw-table">
        <Show when={props.view.total > 0}>
          <div class="sw-table__head" aria-hidden="true">
            <span class="sw-col-flag">{t("table.flag")}</span>
            <For each={environments()}>
              {(env) => (
                <span class="sw-col-env" data-serious={isSerious(props.state.environments, env) ? "true" : undefined}>
                  <Show when={isSerious(props.state.environments, env)}>
                    <IconShield size={12} />
                  </Show>
                  {env}
                </span>
              )}
            </For>
            <span class="sw-col-menu" />
          </div>
        </Show>
        <Show
          when={props.view.total > 0}
          fallback={
            <div class="sw-empty-flags">
              <p class="sw-hint">{t("state.empty")}</p>
              <Show when={props.state.canPush}>
                <Button variant="outline" disabled={props.store.busy()} onClick={() => props.open({ kind: "createFlag", project: props.view.project })}>
                  <IconPlus size={16} />
                  {t("flag.new")}
                </Button>
              </Show>
            </div>
          }
        >
          <ul class="sw-flags">
            <For each={props.view.flags}>
              {(flag) => <FlagRow store={props.store} state={props.state} project={props.view.project} flag={flag} open={props.open} />}
            </For>
          </ul>
        </Show>
      </div>
    </section>
  );
}
