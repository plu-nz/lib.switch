import { INSTANCE_SCHEMA_VERSION, type InstanceData, type SwitchConfig } from "../contract.js";
/** Instance data for the panel, taken from the validated config. Contains no secrets. */
export function buildInstance(config: SwitchConfig): InstanceData {
  const environments: InstanceData["environments"] = {};
  for (const [name, env] of Object.entries(config.environments)) {
    environments[name] = { change: env.change, emergency_off: env.emergency_off };
  }
  return {
    schemaVersion: INSTANCE_SCHEMA_VERSION,
    repository: config.repository,
    address: config.address,
    environments,
  };
}
export function serializeInstance(instance: InstanceData): string {
  return JSON.stringify(instance, null, 2);
}
