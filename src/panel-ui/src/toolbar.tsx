import { For, Show } from "solid-js";
import { Button } from "@plunz/storybook";
import { flagsCount } from "./format.js";
import { t } from "./i18n/index.js";
import { IconChevronDown, IconPlus, IconSearch } from "./icons.js";
import type { Filters } from "./filters.js";
function FilterChip(props: { pressed: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" class="sw-chipbtn" aria-pressed={props.pressed ? "true" : "false"} onClick={() => props.onClick()}>
      {props.label}
    </button>
  );
}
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
        <label class="sw-search">
          <span class="sw-sr">{t("toolbar.search")}</span>
          <IconSearch size={16} class="sw-search__icon" />
          <input
            type="search"
            class="sw-input"
            data-icon="true"
            value={props.filters.query}
            placeholder={t("toolbar.searchPlaceholder")}
            onInput={(e) => props.onChange({ ...props.filters, query: e.currentTarget.value })}
          />
        </label>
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
        <FilterChip pressed={props.filters.onInProd} label={t("toolbar.onInProd")} onClick={() => props.onChange({ ...props.filters, onInProd: !props.filters.onInProd })} />
        <FilterChip pressed={props.filters.partial} label={t("toolbar.partial")} onClick={() => props.onChange({ ...props.filters, partial: !props.filters.partial })} />
        <FilterChip pressed={props.filters.expired} label={t("toolbar.expired")} onClick={() => props.onChange({ ...props.filters, expired: !props.filters.expired })} />
        <FilterChip pressed={props.filters.readyToRemove} label={t("toolbar.readyToRemove")} onClick={() => props.onChange({ ...props.filters, readyToRemove: !props.filters.readyToRemove })} />
        <p class="sw-toolbar__count" aria-live="polite">{flagsCount(props.count)}</p>
      </div>
    </div>
  );
}
