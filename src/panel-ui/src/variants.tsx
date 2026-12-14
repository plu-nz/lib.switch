import { For, Show } from "solid-js";
import type { JsonValue, PanelFlag, PanelFlagState } from "../../contract.js";
import { Badge, Chip } from "@plunz/storybook";
import { t } from "./i18n/index.js";

/** A variant value on one line: strings are quoted, JSON is compact and cut at `max` characters. */
export function valueText(value: JsonValue, max = 36): string {
  const text = JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** The rule of a multivariate state in a few words: the variant served, or the split. */
export function ruleText(state: PanelFlagState): string {
  if (state.serve !== undefined) return state.serve;
  if (state.split !== undefined) {
    return Object.entries(state.split)
      .filter(([, weight]) => weight > 0)
      .map(([name, weight]) => `${name} ${weight}%`)
      .join(" · ");
  }
  return "–";
}

/** Number of keys listed in the targets of a state. */
export function targetsCount(state: PanelFlagState): number {
  return Object.values(state.targets ?? {}).reduce((n, list) => n + list.length, 0);
}

/** The type of a flag and its variants, read only: values are written in YAML or when the flag is created. */
export function VariantSummary(props: { flag: PanelFlag }) {
  return (
    <Show when={props.flag.type}>
      <p class="sw-flag__badges">
        <Badge class="sw-badge-type" data-type={props.flag.type}>{t(`type.${props.flag.type!}` as "type.string")}</Badge>
        <For each={Object.entries(props.flag.variants ?? {})}>
          {([name, value]) => (
            <Chip mono title={JSON.stringify(value, null, 2)}>
              {`${name} = ${valueText(value)}`}
              {name === props.flag.off ? ` (${t("variant.off")})` : ""}
            </Chip>
          )}
        </For>
      </p>
    </Show>
  );
}
