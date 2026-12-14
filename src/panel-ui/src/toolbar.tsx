import { For, Show } from "solid-js";
import { Button, Chip, SearchField } from "@plunz/storybook";
import { flagsCount } from "./format.js";
import { t } from "./i18n/index.js";
import { IconChevronDown, IconPlus } from "./icons.js";
import type { Filters } from "./filters.js";
/** New project and New flag; shown in the toolbar from 640px and in a fixed bar below that. */
export function ActionButtons(props: { busy: boolean; noProjects: boolean; onNewFlag: () => void; onNewProject: () => void }) {
  return (
    <>
      <Button variant="outline" disabled={props.busy} onClick={() => props.onNewProject()}>{t("project.new")}</Button>
      <Button variant="solid" disabled={props.busy || props.noProjects} onClick={() => props.onNewFlag()}>
        <IconPlus size={16} />
        {t("flag.new")}
      </Button>
    </>
  );
}
export function Toolbar(props: {
  filters: Filters;
  projects: string[];
  count: number;
  canPush: boolean;
  busy: boolean;
  onChange: (f: Filters) => void;
  onNewFlag: () => void;
  onNewProject: () => void;
}) {
  const buttons = () => <ActionButtons busy={props.busy} noProjects={props.projects.length === 0} onNewFlag={props.onNewFlag} onNewProject={props.onNewProject} />;
  return (
    <div class="sw-toolbar">
      <div class="sw-toolbar__top">
        <SearchField
          class="sw-search"
          label={t("toolbar.search")}
          clearLabel={t("toolbar.clearSearch")}
          value={props.filters.query}
          placeholder={t("toolbar.searchPlaceholder")}
          onValueChange={(query) => props.onChange({ ...props.filters, query })}
        />
        <Show when={props.canPush}>
          <div class="sw-toolbar__actions">{buttons()}</div>
        </Show>
      </div>
      <div class="sw-toolbar__filters">
        <label class="sw-selectwrap" data-active={props.filters.project ? "true" : undefined}>
          <span class="sw-sr">{t("toolbar.project")}</span>
          <select
            class="sw-select sw-select--pill"
            value={props.filters.project}
            onChange={(e) => props.onChange({ ...props.filters, project: e.currentTarget.value })}
          >
            <option value="" selected={props.filters.project === ""}>{t("toolbar.allProjects")}</option>
            <For each={props.projects}>{(p) => <option value={p} selected={props.filters.project === p}>{p}</option>}</For>
          </select>
          <IconChevronDown size={14} class="sw-selectwrap__icon" />
        </label>
        <Chip selected={props.filters.onInProd} onSelectedChange={(on) => props.onChange({ ...props.filters, onInProd: on })}>{t("toolbar.onInProd")}</Chip>
        <Chip selected={props.filters.partial} onSelectedChange={(on) => props.onChange({ ...props.filters, partial: on })}>{t("toolbar.partial")}</Chip>
        <Chip selected={props.filters.expired} onSelectedChange={(on) => props.onChange({ ...props.filters, expired: on })}>{t("toolbar.expired")}</Chip>
        <Chip selected={props.filters.readyToRemove} onSelectedChange={(on) => props.onChange({ ...props.filters, readyToRemove: on })}>{t("toolbar.readyToRemove")}</Chip>
        <p class="sw-toolbar__count" aria-live="polite">{flagsCount(props.count)}</p>
      </div>
    </div>
  );
}
