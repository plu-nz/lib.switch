import { For, Match, Show, Switch, createMemo, createSignal } from "solid-js";
import { Button, Card, LinkButton, Theme } from "@plunz/storybook";
import { PANEL_LOGIN_PATH, type PanelChange, type PanelState } from "../../contract.js";
import { SwitchButton } from "./components.js";
import {
  ChangeDialog,
  CreateFlagDialog,
  CreateProjectDialog,
  DeleteDialog,
  DescribeDialog,
  FallbackDialog,
} from "./dialogs.js";
import { LOCALES, LOCALE_NAMES, locale, setLocale, t, type Locale } from "./i18n/index.js";
import type { ChangeStatus, Store } from "./store.js";
type Dialog =
  | { kind: "change"; project: string; flag: string; environment: string; enabled: boolean }
  | { kind: "createFlag"; project: string }
  | { kind: "describe"; project: string; flag: string }
  | { kind: "delete"; project: string; flag: string }
  | { kind: "createProject" };
const statusKey = {
  committing: "status.committing",
  waitingDeploy: "status.waitingDeploy",
  deploying: "status.deploying",
  propagating: "status.propagating",
  live: "status.live",
  failed: "status.failed",
  timeout: "status.timeout",
  opened: "status.pullRequest",
} as const;
function StatusBar(props: { status: ChangeStatus; onDismiss: () => void }) {
  const done = () => ["live", "failed", "timeout", "opened"].includes(props.status.step);
  const text = () =>
    t(statusKey[props.status.step], { number: props.status.pullRequest?.number ?? 0 }) +
    (props.status.sha ? ` ${t("status.committed", { sha: props.status.sha.slice(0, 7) })}` : "");
  return (
    <div
      class="sw-status"
      data-step={props.status.step}
      role="status"
      aria-live="polite"
    >
      <span class="sw-status__text">{text()}</span>
      <Show when={props.status.pullRequest}>
        {(pr) => (
          <a href={pr().url} target="_blank" rel="noopener noreferrer">{t("status.viewPullRequest")}</a>
        )}
      </Show>
      <Show when={props.status.runUrl}>
        {(url) => (
          <a href={url()} target="_blank" rel="noopener noreferrer">{t("status.viewRun")}</a>
        )}
      </Show>
      <Show when={done()}>
        <Button variant="ghost" size="sm" onClick={props.onDismiss}>{t("status.dismiss")}</Button>
      </Show>
    </div>
  );
}
function Header(props: { store: Store }) {
  const s = props.store;
  return (
    <header class="sw-header">
      <h1 class="sw-header__title">{t("app.title")}</h1>
      <div class="sw-header__tools">
        <label class="sw-lang">
          <span class="sw-sr">{t("nav.language")}</span>
          <select
            value={locale()}
            aria-label={t("nav.language")}
            onChange={(e) => setLocale(e.currentTarget.value as Locale)}
          >
            <For each={LOCALES}>{(l) => <option value={l} selected={l === locale()}>{LOCALE_NAMES[l]}</option>}</For>
          </select>
        </label>
        <Show when={s.session()}>
          {(me) => (
            <>
              <Show when={me().avatarUrl}>
                <img class="sw-avatar" src={me().avatarUrl} alt="" width="32" height="32" />
              </Show>
              <span class="sw-login" title={t("nav.signedInAs", { login: me().login })}>{me().login}</span>
              <Button variant="outline" size="sm" onClick={() => void s.signOut()}>{t("nav.signOut")}</Button>
            </>
          )}
        </Show>
      </div>
    </header>
  );
}
function SignedOut(props: { store: Store }) {
  return (
    <main class="sw-center">
      <Card surface="raised" class="sw-signin">
        <h2>{t("auth.title")}</h2>
        <Show when={props.store.signInFailed()}>
          <p class="sw-error" role="alert">{t("auth.failed")}</p>
        </Show>
        <Show when={props.store.notice()}>{(n) => <p class="sw-error" role="alert">{n().text}</p>}</Show>
        <LinkButton href={PANEL_LOGIN_PATH} variant="solid">{t("auth.signIn")}</LinkButton>
      </Card>
    </main>
  );
}
function FlagCard(props: {
  store: Store;
  state: PanelState;
  project: string;
  flag: string;
  open: (d: Dialog) => void;
}) {
  const data = () => props.state.projects[props.project]!;
  const info = () => data().flags[props.flag]!;
  const can = () => props.state.canPush && !props.store.busy();
  return (
    <Card class="sw-flag" padding="sm">
      <div class="sw-flag__head">
        <h4 class="sw-flag__name">{props.flag}</h4>
        <Show when={props.state.canPush}>
          <div class="sw-flag__tools">
            <Button variant="ghost" size="sm" onClick={() => props.open({ kind: "describe", project: props.project, flag: props.flag })}>{t("flag.edit")}</Button>
            <Button variant="ghost" size="sm" accent="red" onClick={() => props.open({ kind: "delete", project: props.project, flag: props.flag })}>{t("flag.delete")}</Button>
          </div>
        </Show>
      </div>
      <p class="sw-flag__desc">{info().description}</p>
      <ul class="sw-envs">
        <For each={data().environments}>
          {(env) => {
            const st = () => info().states[env]!;
            const policy = () => props.state.environments[env]?.change ?? "pull_request";
            return (
              <li class="sw-env">
                <div class="sw-env__info">
                <div class="sw-env__who">
                  <span class="sw-env__name">{env}</span>
                  <span class="sw-badge" data-policy={policy()}>
                    {policy() === "direct" ? t("env.direct") : t("env.pullRequest")}
                  </span>
                </div>
                <span class="sw-env__state" data-on={st().enabled ? "true" : "false"}>
                  {st().enabled ? t("flag.on") : t("flag.off")}
                  <Show when={st().rollout < 100}>
                    <small>{t("flag.rollout", { percent: st().rollout })}</small>
                  </Show>
                  <Show when={st().allow}>
                    <small>{t("flag.allow", { count: st().allow! })}</small>
                  </Show>
                  <Show when={st().deny}>
                    <small>{t("flag.deny", { count: st().deny! })}</small>
                  </Show>
                </span>
                </div>
                <Show when={props.state.canPush}>
                  <div class="sw-env__controls">
                  <SwitchButton
                    on={st().enabled}
                    label={`${props.flag} / ${env}: ${st().enabled ? t("flag.on") : t("flag.off")}`}
                    disabled={!can()}
                    onToggle={() =>
                      props.open({ kind: "change", project: props.project, flag: props.flag, environment: env, enabled: !st().enabled })
                    }
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!can()}
                    aria-label={`${t("flag.change")} ${props.flag} / ${env}`}
                    onClick={() =>
                      props.open({ kind: "change", project: props.project, flag: props.flag, environment: env, enabled: st().enabled })
                    }
                  >
                    {t("flag.change")}
                  </Button>
                  </div>
                </Show>
              </li>
            );
          }}
        </For>
      </ul>
    </Card>
  );
}
function Projects(props: { store: Store; state: PanelState; open: (d: Dialog) => void }) {
  const names = createMemo(() => Object.keys(props.state.projects).sort());
  return (
    <>
      <Show when={!props.state.canPush}>
        <p class="sw-banner" role="note">{t("state.readOnly")}</p>
      </Show>
      <For each={props.state.invalid}>
        {(i) => <p class="sw-error" role="alert">{t("state.invalidFile", { file: i.file, problems: i.problems.join("; ") })}</p>}
      </For>
      <Show when={names().length === 0}>
        <p class="sw-hint">{t("state.noProjects")}</p>
      </Show>
      <For each={names()}>
        {(project) => {
          const flags = () => Object.keys(props.state.projects[project]!.flags).sort();
          return (
            <section class="sw-project" aria-labelledby={`p-${project}`}>
              <div class="sw-project__head">
                <h3 id={`p-${project}`}>{project}</h3>
                <span class="sw-hint">{t("project.flags", { count: flags().length })}</span>
                <Show when={props.state.canPush}>
                  <Button variant="outline" size="sm" disabled={props.store.busy()} onClick={() => props.open({ kind: "createFlag", project })}>
                    {t("flag.new")}
                  </Button>
                </Show>
              </div>
              <Show when={flags().length === 0}>
                <p class="sw-hint">{t("state.empty")}</p>
              </Show>
              <div class="sw-flags">
                <For each={flags()}>
                  {(flag) => <FlagCard store={props.store} state={props.state} project={project} flag={flag} open={props.open} />}
                </For>
              </div>
            </section>
          );
        }}
      </For>
      <Show when={props.state.canPush}>
        <div class="sw-project__new">
          <Button variant="outline" disabled={props.store.busy()} onClick={() => props.open({ kind: "createProject" })}>{t("project.new")}</Button>
        </div>
      </Show>
      <section class="sw-prs" aria-labelledby="sw-prs-title">
        <h3 id="sw-prs-title">{t("pr.title")}</h3>
        <Show when={props.state.pullRequests.length > 0} fallback={<p class="sw-hint">{t("pr.none")}</p>}>
          <ul>
            <For each={props.state.pullRequests}>
              {(pr) => (
                <li>
                  <a href={pr.url} target="_blank" rel="noopener noreferrer">#{pr.number} {pr.title}</a>{" "}
                  <span class="sw-hint">{t("pr.by", { author: pr.author })}</span>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>
    </>
  );
}
function Dialogs(props: { store: Store; state: PanelState; dialog: Dialog | undefined; close: () => void }) {
  // A failed change closes its dialog: the reason (conflict notice, pull request offer) is shown on the page.
  const submit = async (c: PanelChange) => {
    const done = await props.store.apply(c);
    if (!done) props.close();
    return done;
  };
  const base = () => ({ onClose: props.close, onSubmit: submit, busy: props.store.busy() });
  const project = (name: string) => props.state.projects[name]!;
  return (
    <>
      <Show when={props.dialog}>
        {(d) => (
          <Switch>
            <Match when={d().kind === "change" && (d() as Extract<Dialog, { kind: "change" }>)}>
              {(c) => (
                <ChangeDialog
                  {...base()}
                  project={c().project}
                  data={project(c().project)}
                  flag={c().flag}
                  environment={c().environment}
                  enabled={c().enabled}
                  policy={props.state.environments[c().environment] ?? { change: "pull_request", emergency_off: false }}
                />
              )}
            </Match>
            <Match when={d().kind === "createFlag" && (d() as Extract<Dialog, { kind: "createFlag" }>)}>
              {(c) => <CreateFlagDialog {...base()} project={c().project} data={project(c().project)} />}
            </Match>
            <Match when={d().kind === "describe" && (d() as Extract<Dialog, { kind: "describe" }>)}>
              {(c) => <DescribeDialog {...base()} project={c().project} data={project(c().project)} flag={c().flag} />}
            </Match>
            <Match when={d().kind === "delete" && (d() as Extract<Dialog, { kind: "delete" }>)}>
              {(c) => <DeleteDialog {...base()} project={c().project} data={project(c().project)} flag={c().flag} />}
            </Match>
            <Match when={d().kind === "createProject"}>
              <CreateProjectDialog {...base()} existing={Object.keys(props.state.projects)} />
            </Match>
          </Switch>
        )}
      </Show>
      <Show when={props.store.fallback()}>
        <FallbackDialog
          onClose={() => props.store.dismissFallback()}
          onAccept={() => void props.store.acceptFallback()}
        />
      </Show>
    </>
  );
}
function Ready(props: { store: Store; state: PanelState }) {
  const [dialog, setDialog] = createSignal<Dialog | undefined>(undefined);
  return (
    <main class="sw-main">
      <div class="sw-repo">
        <span class="sw-hint">{props.state.repository}</span>
        <Button variant="ghost" size="sm" onClick={() => void props.store.reload()}>{t("state.reload")}</Button>
      </div>
      <Show when={props.store.notice()}>
        {(n) => (
          <p class="sw-error" role="alert">
            {n().text}{" "}
            <Button variant="ghost" size="sm" onClick={() => props.store.dismissNotice()}>{t("status.dismiss")}</Button>
          </p>
        )}
      </Show>
      <Show when={props.store.status()}>
        {(st) => <StatusBar status={st()} onDismiss={() => props.store.dismissStatus()} />}
      </Show>
      <Projects store={props.store} state={props.state} open={setDialog} />
      <Dialogs store={props.store} state={props.state} dialog={dialog()} close={() => setDialog(undefined)} />
    </main>
  );
}
export function App(props: { store: Store }) {
  const s = props.store;
  return (
    <Theme mode="system" accent="green" shape="rounded" class="sw-app">
      <Header store={s} />
      <Switch>
        <Match when={s.phase() === "loading"}>
          <p class="sw-center sw-hint" role="status">{t("app.loading")}</p>
        </Match>
        <Match when={s.phase() === "signedOut"}>
          <SignedOut store={s} />
        </Match>
        <Match when={s.phase() === "failed"}>
          <main class="sw-center">
            <Show when={s.notice()}>{(n) => <p class="sw-error" role="alert">{n().text}</p>}</Show>
            <Button variant="outline" onClick={() => void s.init()}>{t("state.retry")}</Button>
          </main>
        </Match>
        <Match when={s.phase() === "ready" && s.state()}>{(state) => <Ready store={s} state={state()} />}</Match>
      </Switch>
    </Theme>
  );
}
