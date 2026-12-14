import { For, Show } from "solid-js";
import { Alert, Button } from "@plunz/storybook";
import { t } from "./i18n/index.js";
import { IconPlus, IconRefresh, IconWifiOff } from "./icons.js";
export function ReadOnlyNotice() {
  return (
    <Alert icon="lock" role="note" title={t("state.readOnlyTitle")}>
      {t("state.readOnly")}
    </Alert>
  );
}
export function InvalidFilesNotice(props: { items: { file: string; problems: string[] }[] }) {
  return (
    <Alert tone="error" icon="file" title={t("state.invalidTitle")}>
      <ul class="sw-problems">
        <For each={props.items}>
          {(i) => <li>{t("state.invalidFile", { file: i.file, problems: i.problems.join("; ") })}</li>}
        </For>
      </ul>
    </Alert>
  );
}
export function ErrorNotice(props: { text: string; onDismiss: () => void; conflict?: boolean }) {
  return (
    <Alert
      tone={props.conflict ? "warning" : "error"}
      icon
      role="alert"
      title={props.conflict ? t("conflict.title") : t("error.title")}
      action={<Button variant="outline" onClick={props.onDismiss}>{t("status.dismiss")}</Button>}
    >
      {props.text}
    </Alert>
  );
}
export function LoadErrorState(props: { text: string | undefined; onRetry: () => void }) {
  return (
    <div role="alert" class="sw-state">
      <span class="sw-state__icon"><IconWifiOff size={24} /></span>
      <p class="sw-state__title">{t("state.loadErrorTitle")}</p>
      <Show when={props.text}>
        <p class="sw-state__text">{props.text}</p>
      </Show>
      <Button variant="outline" onClick={props.onRetry}>
        <IconRefresh size={16} />
        {t("state.retry")}
      </Button>
    </div>
  );
}
export function EmptyProjects(props: { canPush: boolean; busy: boolean; onNew: () => void }) {
  return (
    <div class="sw-state" data-dashed="true">
      <p class="sw-state__title">{t("state.noProjectsTitle")}</p>
      <p class="sw-state__text">{t("state.noProjects")}</p>
      <Show when={props.canPush}>
        <Button variant="solid" disabled={props.busy} onClick={props.onNew}>
          <IconPlus size={16} />
          {t("project.new")}
        </Button>
      </Show>
    </div>
  );
}
export function NoResults(props: { onClear: () => void }) {
  return (
    <div class="sw-state" data-dashed="true">
      <p class="sw-state__text">{t("toolbar.noResults")}</p>
      <Button variant="outline" onClick={props.onClear}>{t("toolbar.clear")}</Button>
    </div>
  );
}
export function LoadingState() {
  return (
    <div class="sw-loading" role="status" aria-busy="true">
      <span class="sw-sr">{t("app.loading")}</span>
      <div class="sw-skeleton sw-skeleton--title" />
      <div class="sw-skeleton sw-skeleton--row" />
      <div class="sw-skeleton sw-skeleton--row" />
      <div class="sw-skeleton sw-skeleton--row" />
    </div>
  );
}
