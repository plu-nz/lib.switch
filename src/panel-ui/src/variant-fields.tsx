import { For, Show, createSignal, createUniqueId } from "solid-js";
import {
  LIST_KEY_RE,
  MAX_STRING_VARIANT_LENGTH,
  MAX_VARIANTS,
  MIN_VARIANTS,
  SEGMENT_REF_RE,
  VARIANT_RE,
  type PanelFlag,
  type PanelFlagState,
} from "../../contract.js";
import { Button } from "@plunz/storybook";
import { Field } from "./components.js";
import { t } from "./i18n/index.js";
import { IconAlert, IconPlus, IconX } from "./icons.js";

// ---- the rule of a multivariate state: serve one variant or split, plus targets ---------------------

export type RuleMode = "serve" | "split";

/** The editable form of a multivariate state: texts the user types, parsed on demand. */
export interface RuleForm {
  mode: () => RuleMode;
  setMode: (mode: RuleMode) => void;
  serve: () => string;
  setServe: (variant: string) => void;
  weights: () => Record<string, string>;
  setWeight: (variant: string, text: string) => void;
  targets: () => Record<string, string>;
  setTargets: (variant: string, text: string) => void;
}

/** Variant names in ascending code-point order: the order a split uses. */
export const variantNames = (flag: PanelFlag): string[] => Object.keys(flag.variants ?? {}).sort();

export function createRuleForm(flag: PanelFlag, state: PanelFlagState): RuleForm {
  const names = variantNames(flag);
  const serving = state.serve ?? flag.off ?? names[0] ?? "";
  const [mode, setMode] = createSignal<RuleMode>(state.split !== undefined ? "split" : "serve");
  const [serve, setServe] = createSignal(serving);
  const [weights, setWeights] = createSignal<Record<string, string>>(
    Object.fromEntries(names.map((n) => [n, String(state.split?.[n] ?? (n === serving ? 100 : 0))])),
  );
  const [targets, setAllTargets] = createSignal<Record<string, string>>(
    Object.fromEntries(names.map((n) => [n, (state.targets?.[n] ?? []).join(" ")])),
  );
  return {
    mode,
    setMode,
    serve,
    setServe,
    weights,
    setWeight: (variant, text) => setWeights((prev) => ({ ...prev, [variant]: text })),
    targets,
    setTargets: (variant, text) => setAllTargets((prev) => ({ ...prev, [variant]: text })),
  };
}

const WEIGHT_RE = /^\d{1,3}$/;

/** The weights as numbers when they are whole numbers from 0 to 100 summing to 100. */
export function parseWeights(form: RuleForm, names: string[]): { split?: Record<string, number>; total: number } {
  const split: Record<string, number> = {};
  let total = 0;
  let valid = true;
  for (const name of names) {
    const text = (form.weights()[name] ?? "").trim();
    const n = WEIGHT_RE.test(text) ? Number(text) : NaN;
    if (!Number.isInteger(n) || n > 100) valid = false;
    else {
      split[name] = n;
      total += n;
    }
  }
  return valid && total === 100 ? { split, total } : { total };
}

/** Targets split into entries (keys and `@segment` references), unique and in order; empty lists are dropped. */
export function parseTargets(form: RuleForm, names: string[]): { targets: Record<string, string[]>; problem?: string } {
  const targets: Record<string, string[]> = {};
  const owner = new Map<string, string>();
  let problem: string | undefined;
  for (const name of names) {
    const entries = [...new Set((form.targets()[name] ?? "").split(/[\s,]+/).filter((e) => e !== ""))];
    for (const entry of entries) {
      if (!LIST_KEY_RE.test(entry) && !SEGMENT_REF_RE.test(entry)) problem ??= t("variant.targetsInvalid", { entry });
      const other = owner.get(entry);
      if (other !== undefined && other !== name && !SEGMENT_REF_RE.test(entry)) problem ??= t("variant.targetsDuplicate", { key: entry });
      owner.set(entry, name);
    }
    if (entries.length > 0) targets[name] = entries;
  }
  return problem === undefined ? { targets } : { targets, problem };
}

export function RuleFields(props: { flag: PanelFlag; form: RuleForm; weightsError?: string | undefined; targetsError?: string | undefined }) {
  const names = () => variantNames(props.flag);
  const modeName = createUniqueId();
  const selectId = createUniqueId();
  return (
    <>
      <fieldset class="sw-fieldset">
        <legend>{t("variant.rule")}</legend>
        <div class="sw-seg">
          <For each={["serve", "split"] as RuleMode[]}>
            {(m) => (
              <label class="sw-seg__item" data-checked={props.form.mode() === m ? "true" : "false"}>
                <input type="radio" name={modeName} checked={props.form.mode() === m} onChange={() => props.form.setMode(m)} />
                {m === "serve" ? t("variant.serve") : t("variant.split")}
              </label>
            )}
          </For>
        </div>
        <Show when={props.form.mode() === "serve"}>
          <div class="sw-field">
            <label for={selectId} class="sw-field__label">{t("variant.serveSelect")}</label>
            <select id={selectId} class="sw-select" value={props.form.serve()} onChange={(e) => props.form.setServe(e.currentTarget.value)}>
              <For each={names()}>{(n) => <option value={n} selected={n === props.form.serve()}>{n}</option>}</For>
            </select>
          </div>
        </Show>
        <Show when={props.form.mode() === "split"}>
          <For each={names()}>
            {(n) => (
              <Field
                label={t("variant.weight", { variant: n })}
                mono
                suffix="%"
                inputmode="numeric"
                value={props.form.weights()[n] ?? ""}
                onInput={(v) => props.form.setWeight(n, v)}
              />
            )}
          </For>
          <Show when={props.weightsError} fallback={<p class="sw-field__hint">{t("variant.weightsHint")}</p>}>
            <p class="sw-field__error" role="alert"><IconAlert size={16} />{props.weightsError}</p>
          </Show>
        </Show>
      </fieldset>
      <fieldset class="sw-fieldset">
        <legend>{t("variant.targets")}</legend>
        <For each={names()}>
          {(n) => (
            <Field
              label={t("variant.targetsFor", { variant: n })}
              mono
              value={props.form.targets()[n] ?? ""}
              onInput={(v) => props.form.setTargets(n, v)}
            />
          )}
        </For>
        <Show when={props.targetsError} fallback={<p class="sw-field__hint">{t("variant.targetsHint")}</p>}>
          <p class="sw-field__error" role="alert"><IconAlert size={16} />{props.targetsError}</p>
        </Show>
      </fieldset>
    </>
  );
}

// ---- the variants of a new flag -----------------------------------------------------------------------

export interface VariantRow {
  name: string;
  value: string;
}

/** The variants as the API takes them, or undefined while a row is incomplete or invalid. */
export function parseVariants(type: "string" | "number", rows: VariantRow[]): Record<string, string | number> | undefined {
  if (rows.length < MIN_VARIANTS || rows.length > MAX_VARIANTS) return undefined;
  const out: Record<string, string | number> = {};
  for (const row of rows) {
    if (!VARIANT_RE.test(row.name) || Object.hasOwn(out, row.name)) return undefined;
    if (type === "string") {
      if (row.value.length > MAX_STRING_VARIANT_LENGTH) return undefined;
      out[row.name] = row.value;
    } else {
      const n = row.value.trim() === "" ? NaN : Number(row.value);
      if (!Number.isFinite(n)) return undefined;
      out[row.name] = n;
    }
  }
  return out;
}

export function VariantEditor(props: {
  type: "string" | "number";
  rows: VariantRow[];
  onRows: (update: (rows: VariantRow[]) => VariantRow[]) => void;
  off: string;
  onOff: (name: string) => void;
  error?: string | undefined;
}) {
  const offId = createUniqueId();
  const set = (i: number, patch: Partial<VariantRow>) => props.onRows((rows) => rows.map((r, at) => (at === i ? { ...r, ...patch } : r)));
  const names = () => props.rows.map((r) => r.name).filter((n) => VARIANT_RE.test(n));
  return (
    <fieldset class="sw-fieldset">
      <legend>{t("create.variants")}</legend>
      <For each={props.rows}>
        {(row, i) => (
          <div class="sw-variant-row">
            <Field label={t("create.variantName", { n: i() + 1 })} mono value={row.name} onInput={(v) => set(i(), { name: v })} />
            <Field
              label={t("create.variantValue", { n: i() + 1 })}
              mono={props.type === "number"}
              inputmode={props.type === "number" ? "numeric" : "text"}
              value={row.value}
              onInput={(v) => set(i(), { value: v })}
            />
            <button
              type="button"
              class="sw-iconbtn"
              aria-label={t("create.removeVariant", { n: i() + 1 })}
              title={t("create.removeVariant", { n: i() + 1 })}
              disabled={props.rows.length <= MIN_VARIANTS}
              onClick={() => props.onRows((rows) => rows.filter((_, at) => at !== i()))}
            >
              <IconX size={16} />
            </button>
          </div>
        )}
      </For>
      <Button
        variant="outline"
        size="sm"
        disabled={props.rows.length >= MAX_VARIANTS}
        onClick={() => props.onRows((rows) => [...rows, { name: "", value: "" }])}
      >
        <IconPlus size={14} />
        {t("create.addVariant")}
      </Button>
      <div class="sw-field">
        <label for={offId} class="sw-field__label">{t("create.off")}</label>
        <select id={offId} class="sw-select" value={props.off} onChange={(e) => props.onOff(e.currentTarget.value)}>
          <For each={names()}>{(n) => <option value={n} selected={n === props.off}>{n}</option>}</For>
        </select>
      </div>
      <Show when={props.error} fallback={<p class="sw-field__hint">{t("create.variantsHint")}</p>}>
        <p class="sw-field__error" role="alert"><IconAlert size={16} />{props.error}</p>
      </Show>
    </fieldset>
  );
}
