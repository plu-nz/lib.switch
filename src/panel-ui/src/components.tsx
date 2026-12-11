import { createUniqueId, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "@plunz/storybook";
import { t } from "./i18n/index.js";
/** A modal dialog on the native `<dialog>` element: focus trap, Escape, and inertness come from the browser. */
export function Modal(props: { title: string; onClose: () => void; children: JSX.Element; wide?: boolean }) {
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
      aria-labelledby={titleId}
      onClose={() => props.onClose()}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself.
        if (e.target === dialog) props.onClose();
      }}
    >
      <div class="sw-dialog__body">
        <h2 id={titleId} class="sw-dialog__title">{props.title}</h2>
        {props.children}
      </div>
    </dialog>
  );
}
export function DialogActions(props: { confirm: string; onCancel: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <div class="sw-actions">
      <Button type="button" variant="ghost" onClick={() => props.onCancel()}>{t("change.cancel")}</Button>
      <Button type="submit" variant="solid" accent={props.danger ? "red" : undefined} disabled={props.disabled}>{props.confirm}</Button>
    </div>
  );
}
/** An on/off control that opens a confirmation instead of changing state itself. */
export function SwitchButton(props: { on: boolean; label: string; disabled?: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.on ? "true" : "false"}
      aria-label={props.label}
      class="sw-switch"
      disabled={props.disabled}
      onClick={() => props.onToggle()}
    >
      <span class="sw-switch__thumb" aria-hidden="true" />
    </button>
  );
}
