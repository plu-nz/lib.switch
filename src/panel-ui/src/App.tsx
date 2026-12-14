import { For, Match, Show, Switch, createMemo, createSignal } from "solid-js";
import { Badge, Theme, LinkButton } from "@plunz/storybook";
import { PANEL_LOGIN_PATH, type PanelChange, type PanelState } from "../../contract.js";
import { IconButton } from "./components.js";
import {
  ChangeDialog,
  CreateFlagDialog,
  CreateProjectDialog,
  DeleteDialog,
  DescribeDialog,
  FallbackDialog,
  PullDialog,
} from "./dialogs.js";
import type { Dialog } from "./dialog-types.js";
import { NO_FILTERS, visibleProjects, type Filters } from "./filters.js";
import { ProjectSection } from "./flags.js";
import { LOCALES, locale, setLocale, t, type Locale } from "./i18n/index.js";
import { IconGitHub, IconGlobe, IconRepo, IconSignOut, SwitchMark } from "./icons.js";
import { PullRequestList, RevisionInfo } from "./side.js";
import { StatusCard } from "./status-card.js";
import {
  EmptyProjects,
  ErrorNotice,
  InvalidFilesNotice,
  LoadErrorState,
  LoadingState,
  NoResults,
  ReadOnlyNotice,
} from "./states.js";
import type { Store } from "./store.js";
import { ActionButtons, Toolbar } from "./toolbar.js";
function Header(props: { store: Store }) {
  const s = props.store;
  return (
    <header class="sw-header">
      <div class="sw-header__inner">
        <span class="sw-brand">
          <SwitchMark size={22} />
          <span class="sw-brand__name">{t("app.title")}</span>
        </span>
        <Show when={s.state()}>
          {(state) => (
            <>
              <span class="sw-header__sep" aria-hidden="true">/</span>
              <a class="sw-header__repo" href={`https://github.com/${state().repository}`} target="_blank" rel="noopener noreferrer">
                <IconRepo size={14} />
                <span class="sw-header__repotext">{state().repository}</span>
              </a>
              <Show when={!state().canPush}>
                <Badge class="sw-readonly-badge">{t("nav.readOnly")}</Badge>
              </Show>
            </>
          )}
        </Show>
        <div class="sw-header__tools">
          <label class="sw-lang">
            <span class="sw-sr">{t("nav.language")}</span>
            <IconGlobe size={16} class="sw-lang__icon" />
            <select
              class="sw-lang__select"
              value={locale()}
              aria-label={t("nav.language")}
              onChange={(e) => setLocale(e.currentTarget.value as Locale)}
            >
              <For each={LOCALES}>{(l) => <option value={l} selected={l === locale()}>{l.toUpperCase()}</option>}</For>
            </select>
          </label>
          <Show when={s.session()}>
            {(me) => (
              <>
                <span class="sw-user" title={t("nav.signedInAs", { login: me().login })}>
                  <Show when={me().avatarUrl}>
                    <img class="sw-avatar" src={me().avatarUrl} alt="" width="28" height="28" />
                  </Show>
                  <span class="sw-login">{me().login}</span>
                </span>
                <IconButton label={t("nav.signOut")} onClick={() => void s.signOut()}>
                  <IconSignOut size={18} />
                </IconButton>
              </>
            )}
          </Show>
        </div>
      </div>
    </header>
  );
}
function SignedOut(props: { store: Store }) {
  return (
    <main class="sw-center">
      <div class="sw-signin">
        <SwitchMark size={32} />
        <h1 class="sw-signin__title">{t("auth.heading")}</h1>
        <Show when={props.store.signInFailed()}>
          <p class="sw-callout" data-tone="danger" role="alert">{t("auth.failed")}</p>
        </Show>
        <Show when={props.store.notice()}>{(n) => <p class="sw-callout" data-tone="warning" role="alert">{n().text}</p>}</Show>
        <LinkButton href={PANEL_LOGIN_PATH} variant="solid" class="sw-signin__button">
          <IconGitHub size={18} />
          {t("auth.signIn")}
        </LinkButton>
        <p class="sw-hint">{t("auth.note")}</p>
      </div>
    </main>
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
              {(c) => <CreateFlagDialog {...base()} project={c().project} projects={props.state.projects} />}
            </Match>
            <Match when={d().kind === "describe" && (d() as Extract<Dialog, { kind: "describe" }>)}>
              {(c) => <DescribeDialog {...base()} project={c().project} data={project(c().project)} flag={c().flag} />}
            </Match>
            <Match when={d().kind === "delete" && (d() as Extract<Dialog, { kind: "delete" }>)}>
              {(c) => <DeleteDialog {...base()} project={c().project} data={project(c().project)} flag={c().flag} />}
            </Match>
            <Match when={d().kind === "pull" && (d() as Extract<Dialog, { kind: "pull" }>)}>
              {(c) => (
                <PullDialog
                  action={c().action}
                  pr={c().pr}
                  environments={props.state.environments}
                  load={() => props.store.previewPull(c().pr)}
                  busy={props.store.busy()}
                  onClose={props.close}
                  onConfirm={async () => {
                    const pr = c().pr;
                    const run = c().action === "accept" ? props.store.acceptPull : c().action === "discard" ? props.store.discardPull : props.store.updatePull;
                    await run(pr);
                    props.close();
                  }}
                />
              )}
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
  const [filters, setFilters] = createSignal<Filters>(NO_FILTERS);
  const views = createMemo(() => visibleProjects(props.state, filters()));
  const count = () => views().reduce((n, v) => n + v.flags.length, 0);
  const projectNames = () => Object.keys(props.state.projects).sort();
  const newFlag = () => {
    const project = filters().project || projectNames()[0];
    if (project) setDialog({ kind: "createFlag", project });
  };
  const newProject = () => setDialog({ kind: "createProject" });
  return (
    <>
      <main class="sw-main">
        <div class="sw-content">
          <h1 class="sw-sr">{t("auth.title")}</h1>
          <Show when={!props.state.canPush}>
            <ReadOnlyNotice />
          </Show>
          <Show when={props.state.invalid.length > 0}>
            <InvalidFilesNotice items={props.state.invalid} />
          </Show>
          <Show when={props.store.notice()}>
            {(n) => <ErrorNotice text={n().text} conflict={n().text === t("conflict.message")} onDismiss={() => props.store.dismissNotice()} />}
          </Show>
          <Show
            when={projectNames().length > 0}
            fallback={<EmptyProjects canPush={props.state.canPush} busy={props.store.busy()} onNew={newProject} />}
          >
            <Toolbar
              filters={filters()}
              projects={projectNames()}
              count={count()}
              canPush={props.state.canPush}
              busy={props.store.busy()}
              onChange={setFilters}
              onNewFlag={newFlag}
              onNewProject={newProject}
            />
            <Show when={views().length > 0} fallback={<NoResults onClear={() => setFilters(NO_FILTERS)} />}>
              <For each={views()}>
                {(view) => <ProjectSection store={props.store} state={props.state} view={view} open={setDialog} />}
              </For>
            </Show>
          </Show>
        </div>
        <aside class="sw-aside" aria-label={t("aside.label")}>
          <RevisionInfo
            repository={props.state.repository}
            revision={props.state.revision}
            live={props.store.live()}
            onReload={() => void props.store.reload()}
          />
          <PullRequestList
            items={props.state.pullRequests}
            canPush={props.state.canPush}
            busy={props.store.busy()}
            onAction={(action, pr) => setDialog({ kind: "pull", action, pr })}
          />
        </aside>
      </main>
      <div class="sw-dock">
        <div class="sw-dock__status" role="status" aria-live="polite">
          <Show when={props.store.status()}>
            {(st) => <StatusCard status={st()} onDismiss={() => props.store.dismissStatus()} />}
          </Show>
        </div>
        <Show when={props.state.canPush && projectNames().length > 0}>
          <div class="sw-actionbar">
            <ActionButtons busy={props.store.busy()} noProjects={false} onNewFlag={newFlag} onNewProject={newProject} />
          </div>
        </Show>
      </div>
      <Dialogs store={props.store} state={props.state} dialog={dialog()} close={() => setDialog(undefined)} />
    </>
  );
}
export function App(props: { store: Store }) {
  const s = props.store;
  return (
    <Theme mode="system" accent="blue" shape="rounded" class="sw-app">
      <Header store={s} />
      <Switch>
        <Match when={s.phase() === "loading"}>
          <main class="sw-center"><LoadingState /></main>
        </Match>
        <Match when={s.phase() === "signedOut"}>
          <SignedOut store={s} />
        </Match>
        <Match when={s.phase() === "failed"}>
          <main class="sw-center">
            <LoadErrorState text={s.notice()?.text} onRetry={() => void s.init()} />
          </main>
        </Match>
        <Match when={s.phase() === "ready" && s.state()}>{(state) => <Ready store={s} state={state()} />}</Match>
      </Switch>
    </Theme>
  );
}
