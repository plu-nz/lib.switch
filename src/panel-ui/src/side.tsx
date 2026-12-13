import { For, Show } from "solid-js";
import { Button } from "@plunz/storybook";
import type { PanelPullRequest, PanelState } from "../../contract.js";
import { t } from "./i18n/index.js";
import { IconButton } from "./components.js";
import { IconAlert, IconCommit, IconExternal, IconPullRequest, IconRefresh } from "./icons.js";
export function PullRequestList(props: {
  items: PanelState["pullRequests"];
  canPush: boolean;
  busy: boolean;
  onAction: (action: "accept" | "discard" | "update", pr: PanelPullRequest) => void;
}) {
  return (
    <section class="sw-card" aria-labelledby="sw-prs-title">
      <div class="sw-card__head">
        <h2 id="sw-prs-title" class="sw-card__title">
          <IconPullRequest size={16} />
          {t("pr.title")}
        </h2>
        <span class="sw-card__count">{props.items.length}</span>
      </div>
      <Show when={props.items.length > 0} fallback={<p class="sw-card__empty">{t("pr.none")}</p>}>
        <ul class="sw-prs">
          <For each={props.items}>
            {(pr) => (
              <li>
                <a class="sw-pr" href={pr.url} target="_blank" rel="noopener noreferrer">
                  <span class="sw-pr__avatar" aria-hidden="true">{pr.author.slice(0, 1)}</span>
                  <span class="sw-pr__text">
                    <span class="sw-pr__title">{pr.title}</span>
                    <span class="sw-pr__meta">
                      <span class="sw-mono">#{pr.number}</span> {t("pr.by", { author: pr.author })}
                    </span>
                  </span>
                  <IconExternal size={14} class="sw-pr__icon" />
                </a>
                <Show when={props.canPush}>
                  <div class="sw-pr__actions" role="group" aria-label={t("pr.actionsFor", { number: pr.number })}>
                    <Show when={pr.conflicting}>
                      <span class="sw-pr__conflict"><IconAlert size={14} />{t("pr.conflicting")}</span>
                    </Show>
                    <Button variant="solid" disabled={props.busy} onClick={() => props.onAction("accept", pr)}>{t("pr.accept")}</Button>
                    <Show when={pr.conflicting}>
                      <Button variant="outline" disabled={props.busy} onClick={() => props.onAction("update", pr)}>{t("pr.update")}</Button>
                    </Show>
                    <Button variant="outline" disabled={props.busy} onClick={() => props.onAction("discard", pr)}>{t("pr.discard")}</Button>
                  </div>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}
/** The commit of main being shown, next to the revision the Worker serves (from `/healthz`, when it answers). */
export function RevisionInfo(props: { repository: string; revision: string; live: string | undefined; onReload: () => void }) {
  const synced = () => props.live === props.revision;
  return (
    <section class="sw-card sw-rev" aria-label={t("rev.title")}>
      <div class="sw-rev__row">
        <span class="sw-rev__label">{t("rev.showing")}</span>
        <a class="sw-rev__sha" href={`https://github.com/${props.repository}/commit/${props.revision}`} target="_blank" rel="noopener noreferrer">
          <IconCommit size={14} />
          {props.revision.slice(0, 7)}
        </a>
      </div>
      <div class="sw-rev__row">
        <span class="sw-rev__label">{t("rev.live")}</span>
        <span class="sw-rev__sha">
          <Show when={props.live} fallback={<span class="sw-rev__unknown">{t("rev.unknown")}</span>}>
            <span class="sw-dot" data-synced={synced() ? "true" : "false"} aria-hidden="true" />
            {props.live!.slice(0, 7)}
            <span class="sw-sr">{synced() ? t("rev.same") : t("rev.behind")}</span>
          </Show>
        </span>
      </div>
      <div class="sw-rev__row">
        <span class="sw-rev__label">{props.repository}</span>
        <IconButton label={t("state.reload")} onClick={props.onReload}>
          <IconRefresh size={16} />
        </IconButton>
      </div>
    </section>
  );
}
