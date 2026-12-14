import { Show, createUniqueId, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Badge, Button } from "@plunz/storybook";
import { t } from "./i18n/index.js";
import { IconAlert, IconCommit, IconPullRequest, IconX } from "./icons.js";
/** A modal dialog on the native `<dialog>` element: focus trap, Escape, and inertness come from the browser. */
export function Modal(props: {
  title: string;
  description?: JSX.Element;
  danger?: boolean;
  onClose: () => void;
  children: JSX.Element;
}) {
  const titleId = createUniqueId();
  let dialog!: HTMLDialogElement;
  onSettled(() => {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    dialog.querySelector<HTMLElement>("[data-autofocus], input:not([type=radio]):not([disabled]), textarea")?.focus();
  });
  return (
    <dialog
      ref={dialog}
      class="sw-dialog"
      data-danger={props.danger ? "true" : undefined}
      aria-labelledby={titleId}
      onClose={() => props.onClose()}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself.
        if (e.target === dialog) props.onClose();
      }}
    >
      <div class="sw-dialog__head">
        <Show when={props.danger}>
          <IconAlert size={20} class="sw-dialog__icon" />
        </Show>
        <div class="sw-dialog__heading">
          <h2 id={titleId} class="sw-dialog__title">{props.title}</h2>
          <Show when={props.description}>
            <div class="sw-dialog__desc">{props.description}</div>
          </Show>
        </div>
        <IconButton label={t("dialog.close")} onClick={() => props.onClose()}>
          <IconX size={18} />
        </IconButton>
      </div>
      <div class="sw-dialog__body">{props.children}</div>
    </dialog>
  );
}
export function DialogActions(props: { confirm: string; onCancel: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <div class="sw-actions">
      <Button type="button" variant="outline" onClick={() => props.onCancel()}>{t("change.cancel")}</Button>
      <Button type="submit" variant="solid" accent={props.danger ? "red" : undefined} disabled={props.disabled}>{props.confirm}</Button>
    </div>
  );
}
/** An icon-only button with an accessible name. */
export function IconButton(props: { label: string; onClick?: () => void; disabled?: boolean; children: JSX.Element }) {
  return (
    <button type="button" class="sw-iconbtn" aria-label={props.label} title={props.label} disabled={props.disabled} onClick={() => props.onClick?.()}>
      {props.children}
    </button>
  );
}
/** A labelled text input with hint, error and an optional suffix such as `%`. */
export function Field(props: {
  label: string;
  value: string;
  onInput: (value: string) => void;
  hint?: string;
  error?: string;
  mono?: boolean;
  suffix?: string;
  inputmode?: "numeric" | "text";
  maxlength?: number;
}) {
  const id = createUniqueId();
  const describedBy = () => (props.error ? `${id}-error` : props.hint ? `${id}-hint` : undefined);
  return (
    <div class="sw-field">
      <label for={id} class="sw-field__label">{props.label}</label>
      <div class="sw-field__control">
        <input
          id={id}
          type="text"
          class="sw-input"
          data-mono={props.mono ? "true" : undefined}
          data-suffix={props.suffix ? "true" : undefined}
          value={props.value}
          inputmode={props.inputmode}
          maxlength={props.maxlength}
          autocomplete="off"
          autocapitalize="none"
          spellcheck={false}
          aria-invalid={props.error ? "true" : undefined}
          aria-describedby={describedBy()}
          onInput={(e) => props.onInput(e.currentTarget.value)}
        />
        <Show when={props.suffix}>
          <span class="sw-field__suffix" aria-hidden="true">{props.suffix}</span>
        </Show>
      </div>
      <Show when={props.error}>
        <p id={`${id}-error`} class="sw-field__error"><IconAlert size={16} />{props.error}</p>
      </Show>
      <Show when={!props.error && props.hint}>
        <p id={`${id}-hint`} class="sw-field__hint">{props.hint}</p>
      </Show>
    </div>
  );
}

/** How changes reach main in an environment. */
export function PolicyBadge(props: { policy: "direct" | "pull_request" }) {
  return (
    <Badge tone={props.policy === "direct" ? "neutral" : "warning"} data-policy={props.policy}>
      {props.policy === "direct" ? <IconCommit size={12} /> : <IconPullRequest size={12} />}
      {props.policy === "direct" ? t("env.direct") : t("env.pullRequest")}
    </Badge>
  );
}
