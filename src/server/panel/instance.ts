import {
  CONFIG_CHANGE_MODES,
  ENVIRONMENT_RE,
  INSTANCE_SCHEMA_VERSION,
  REPOSITORY_RE,
  type InstanceData,
} from "../../contract.js";
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
/** Throws unless `value` is valid instance data (the content of `.switch/instance.json`). */
export function parseInstance(value: unknown): InstanceData {
  const fail = (what: string): never => {
    throw new Error(`invalid instance data: ${what}`);
  };
  if (!isRecord(value)) return fail("not an object");
  if (value["schemaVersion"] !== INSTANCE_SCHEMA_VERSION) {
    return fail(`unsupported schemaVersion; expected ${INSTANCE_SCHEMA_VERSION}`);
  }
  const repository = value["repository"];
  if (typeof repository !== "string" || !REPOSITORY_RE.test(repository)) return fail("repository");
  const address = value["address"];
  let origin: string | undefined;
  try {
    origin = typeof address === "string" ? new URL(address).origin : undefined;
  } catch {
    origin = undefined;
  }
  if (typeof address !== "string" || origin !== address || !address.startsWith("https://")) return fail("address");
  const environments = value["environments"];
  if (!isRecord(environments)) return fail("environments");
  const out: InstanceData["environments"] = {};
  for (const [name, env] of Object.entries(environments)) {
    if (!ENVIRONMENT_RE.test(name) || !isRecord(env)) return fail(`environment "${name}"`);
    const change = env["change"];
    if (typeof change !== "string" || !CONFIG_CHANGE_MODES.includes(change) || typeof env["emergency_off"] !== "boolean") {
      return fail(`environment "${name}"`);
    }
    out[name] = { change: change as "direct" | "pull_request", emergency_off: env["emergency_off"] };
  }
  return { schemaVersion: INSTANCE_SCHEMA_VERSION, repository, address, environments: out };
}
