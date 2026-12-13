/** Files that `switch init` writes, rendered from answers. Bundled into the CLI; nothing is read from disk. */
import { CONFIG_FILE, DEFAULT_SNAPSHOT_BRANCH } from "../contract.js";

export const ENGINE_REPOSITORY = "plu-nz/lib.switch";
export const WORKFLOW_PATH = ".github/workflows";
/** Same compatibility date and pins as the reference instance. */
export const COMPATIBILITY_DATE = "2026-12-07";
export const INSTANCE_DEV_DEPENDENCIES: Readonly<Record<string, string>> = {
  "@types/node": "24.19.4",
  typescript: "7.0.2",
  vitest: "5.1.2",
  wrangler: "4.171.1",
};

export type InstanceRuntime = "cloudflare" | "node" | "none";

export interface InstanceAnswers {
  /** `cloudflare` (default): a Worker with the panel; `node`: the adopter runs the server; `none`: backends only. */
  runtime?: InstanceRuntime;
  repository: string;
  /** Public origin, `https://host`. */
  address: string;
  workerName: string;
  accountIdVar: string;
  project: string;
  environments: readonly string[];
  /** GitHub user or team for CODEOWNERS, starting with `@`. */
  owner: string;
}

/** Release tarball URL of the engine. */
export function tarballUrl(version: string): string {
  return `https://github.com/${ENGINE_REPOSITORY}/releases/download/v${version}/plunz-switch-${version}.tgz`;
}

/** Reusable workflow reference, pinned to the release tag. */
export function reusable(file: string, version: string): string {
  return `${ENGINE_REPOSITORY}/${WORKFLOW_PATH}/${file}@v${version}`;
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2) + "\n";
}

function environmentsYaml(environments: readonly string[]): string {
  return environments
    .map((e) => {
      const prod = e === "prod";
      return `  ${e}:\n    change: ${prod ? "pull_request" : "direct"}\n    emergency_off: ${prod}\n`;
    })
    .join("");
}

function callerIntegration(version: string): string {
  return `name: Integration

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  check:
    uses: ${reusable("instance-check.yml", version)}
`;
}

function callerDeploy(version: string): string {
  return `name: Deploy

on:
  push:
    branches: [main]

permissions:
  contents: read

# Do not set a concurrency group here: the reusable workflows set their own.
jobs:
  # Same checks as Integration (flags, compile, typecheck, tests): nothing is published or deployed when they fail.
  check:
    uses: ${reusable("instance-check.yml", version)}
  publish:
    needs: check
    permissions:
      contents: write
    uses: ${reusable("instance-publish.yml", version)}

  deploy:
    needs: publish
    permissions:
      contents: read
    uses: ${reusable("instance-deploy.yml", version)}
    secrets:
      CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
`;
}

function callerToggle(version: string): string {
  return `name: Toggle flag

on:
  workflow_dispatch:
    inputs:
      project:
        description: Project (for example stock)
        type: string
        required: true
      environment:
        description: Environment (for example dev or prod)
        type: string
        required: true
      flag:
        description: Flag name
        type: string
        required: true
      enabled:
        description: Set the flag on or off, or leave it unchanged
        type: choice
        options: [unchanged, 'true', 'false']
        default: unchanged
        required: true
      rollout:
        description: Rollout percentage, 0 to 100. Leave empty to keep the current rollout.
        type: string
        required: false

permissions:
  contents: read

jobs:
  toggle:
    permissions:
      contents: write
    uses: ${reusable("instance-toggle.yml", version)}
    with:
      project: \${{ inputs.project }}
      environment: \${{ inputs.environment }}
      flag: \${{ inputs.flag }}
      enabled: \${{ inputs.enabled }}
      rollout: \${{ inputs.rollout }}

  publish:
    needs: toggle
    permissions:
      contents: write
    uses: ${reusable("instance-publish.yml", version)}
    with:
      ref: \${{ needs.toggle.outputs.sha }}

  deploy:
    needs: [toggle, publish]
    permissions:
      contents: read
    uses: ${reusable("instance-deploy.yml", version)}
    with:
      ref: \${{ needs.toggle.outputs.sha }}
    secrets:
      CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
`;
}

function callerCleanup(version: string): string {
  return `name: Clean up Switch branches

on:
  pull_request:
    types: [closed]

permissions:
  contents: read

jobs:
  cleanup:
    permissions:
      contents: write
    uses: ${reusable("instance-cleanup.yml", version)}
`;
}

/** The four caller workflows, keyed by file name. Exported for the workflow policy test. */
export function callerWorkflows(version: string): Record<string, string> {
  return {
    "integration.yml": callerIntegration(version),
    "deploy.yml": callerDeploy(version),
    "toggle.yml": callerToggle(version),
    "cleanup.yml": callerCleanup(version),
  };
}

/** Every file of a new instance, keyed by path relative to the instance root. */
export function renderInstance(a: InstanceAnswers, version: string): Record<string, string> {
  const host = new URL(a.address).host;
  const runtime = a.runtime ?? "cloudflare";
  const cf = runtime === "cloudflare";
  const files: Record<string, string> = {};
  files[CONFIG_FILE] = `version: 1
repository: ${a.repository}
address: ${a.address}
runtime: ${runtime}
snapshot_branch: ${DEFAULT_SNAPSHOT_BRANCH}
${cf ? `cloudflare:\n  worker_name: ${a.workerName}\n  account_id_var: ${a.accountIdVar}\n` : ""}environments:
${environmentsYaml(a.environments)}`;
  files[`flags/${a.project}.yaml`] = `project: ${a.project}
environments: [${a.environments.join(", ")}]
flags:
  example_flag:
    description: Example flag. Replace it with your own.
${a.environments.map((e) => `    ${e}: { enabled: false }\n`).join("")}`;
  if (cf) files["src/index.ts"] = `import { createSwitchWorker } from "@plunz/switch/cloudflare";
import instance from "../.switch/instance.json";
import snapshot from "../.switch/snapshot.json";

export default createSwitchWorker(snapshot, { instance });
`;
  if (cf) files["wrangler.jsonc"] = json({
    $schema: "node_modules/wrangler/config-schema.json",
    name: a.workerName,
    main: "src/index.ts",
    compatibility_date: COMPATIBILITY_DATE,
    routes: [{ pattern: host, custom_domain: true }],
    workers_dev: false,
    preview_urls: false,
    observability: { enabled: false },
  });
  files["package.json"] = json({
    name: a.repository.split("/")[1],
    version: "0.0.0",
    private: true,
    description: "Switch instance: flags, Worker entry, and deploy workflows.",
    type: "module",
    packageManager: "pnpm@12.16.1",
    engines: { node: ">=24" },
    scripts: cf
      ? {
          build: "switch compile flags --out .switch/snapshot.json && tsc --noEmit",
          check:
            "switch check flags && switch compile flags --out .switch/snapshot.json && tsc --noEmit && vitest run --passWithNoTests",
          dev: "pnpm build && wrangler dev",
          "dry-run": "pnpm build && wrangler deploy --dry-run",
        }
      : {
          build: "switch compile flags --out .switch/snapshot.json",
          check: "switch check flags && switch compile flags --out .switch/snapshot.json",
        },
    devDependencies: {
      "@plunz/switch": tarballUrl(version),
      ...(cf ? INSTANCE_DEV_DEPENDENCIES : {}),
    },
  });
  if (cf) files["pnpm-workspace.yaml"] = "allowBuilds:\n  esbuild: true\n  workerd: true\n";
  if (cf) files["tsconfig.json"] = json({
    compilerOptions: {
      target: "ES2023",
      lib: ["ES2023", "DOM", "DOM.Iterable"],
      module: "ESNext",
      moduleResolution: "Bundler",
      resolveJsonModule: true,
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      verbatimModuleSyntax: true,
      isolatedModules: true,
      skipLibCheck: true,
      noEmit: true,
      types: ["node"],
    },
    include: ["src", "test"],
  });
  files[".gitignore"] = "node_modules/\n.switch/\n.dev.vars\n.wrangler/\n*.log\n";
  files[".github/CODEOWNERS"] = `# Flags and workflows change what production serves.
* ${a.owner}
/flags/ ${a.owner}
/switch.config.yaml ${a.owner}
/.github/ ${a.owner}
`;
  for (const [name, text] of Object.entries(callerWorkflows(version))) {
    files[`${WORKFLOW_PATH}/${name}`] = text;
  }
  const name = a.repository.split("/")[1];
  const host2 = host;
  const intro =
    cf
      ? `feature flags served from \`${a.address}\` by the Cloudflare Worker \`${a.workerName}\``
      : runtime === "node"
        ? `feature flags served from \`${a.address}\` by a Node server that you run`
        : "feature flags read by backends from the snapshot branch; there is no flag server";
  const setup = cf
    ? `## First setup

1. \`pnpm install\` and commit \`pnpm-lock.yaml\`.
2. Create a Cloudflare API token that can deploy the Worker and its custom domain, and store it as the repository secret \`CLOUDFLARE_API_TOKEN\`. Store the account ID as the repository variable \`${a.accountIdVar}\`.
3. Push to \`main\`. The deploy workflow creates the Worker and the custom domain \`${host2}\`.
4. Run \`pnpm exec switch provision\` to create one token per project and environment and set their hashes as Worker secrets. The raw tokens print once.

## The panel (optional web editor)
The Worker also serves a panel at \`${a.address}/\`: sign in with GitHub, flip flags, and open pull requests, all as your own GitHub user. It is enabled because \`src/index.ts\` passes \`.switch/instance.json\` (written by \`switch compile\`) to \`createSwitchWorker\`. To use it:
1. Run \`pnpm exec switch github-app --org <org>\` (or \`--user\`) and open the printed URL to register a GitHub App. Generate a client secret and install the App on this repository only.
2. Run \`pnpm exec switch provision --panel\` (needs the same Cloudflare token as above). It sets \`SWITCH_GITHUB_CLIENT_ID\`, \`SWITCH_GITHUB_CLIENT_SECRET\`, and \`SWITCH_SESSION_KEY\` as Worker secrets; \`--rotate-panel\` replaces them and signs everyone out.
3. For environments with \`change: pull_request\`, protect \`main\` (require a pull request and a CODEOWNERS review) so the panel's pull requests are the only way in. \`emergency_off: true\` lets the panel turn a flag off directly there.
Until step 2 is done the panel answers \`503 not_configured\`; the flags API is unaffected.
Flags control UI only, never authorization.

`
    : runtime === "node"
      ? `## First setup

1. \`pnpm install\` and commit \`pnpm-lock.yaml\`.
2. Run the flag server yourself (the \`@plunz/switch\` Node library or image) at \`${a.address}\`. \`instance-deploy.yml\` does nothing for \`runtime: node\`.

`
      : `## First setup

1. \`pnpm install\` and commit \`pnpm-lock.yaml\`.
2. There is no flag server (\`runtime: none\`) and so no panel. \`instance-deploy.yml\` does nothing. Backends read the snapshot branch.

`;
  files["README.md"] = `# ${name}

A [Switch](https://github.com/${ENGINE_REPOSITORY}) instance: ${intro}.

- \`flags/\`: one YAML file per project. Edit with \`pnpm exec switch set flags ...\` or a pull request. A state may also list \`allow\` and \`deny\` keys (opaque IDs or hashes, never personal data; at most 500 each): a key in \`deny\` never gets the flag, a key in \`allow\` always does, when the flag is on.
- \`switch.config.yaml\`: address, runtime, snapshot branch${cf ? ", Worker," : ""} and environments.
- \`.github/workflows/\`: thin callers of the reusable workflows of \`${ENGINE_REPOSITORY}\`, pinned at \`v${version}\`.

${setup}## Backends

Every push to \`main\` runs \`instance-publish.yml\`, which commits the compiled rules to the branch \`${DEFAULT_SNAPSHOT_BRANCH}\` (\`snapshot_branch\` in \`switch.config.yaml\`): \`snapshot.json\`, \`instance.json\`, and one rules document per project and environment at \`<project>/<env>.json\`. A backend reads that file with a read-only token, evaluates flags locally with the shared rules, and polls with conditional requests. The format is in the engine's \`docs/contract.md\` (rules document) and \`schema/rules.schema.json\`.
${cf ? `
A backend can also read \`GET ${a.address}/v1/rules\` with a server token (\`sws_...\`) instead of using GitHub: \`pnpm exec switch provision --server <project/env>[,...]\` sets the secret and prints the token once. Client tokens do not work there, and server tokens do not work on \`/v1/flags\`.
` : ""}`;
  files["AGENTS.md"] = `# Agent instructions: ${name}

A Switch instance. The engine is \`@plunz/switch\` (${ENGINE_REPOSITORY}), pinned to release \`v${version}\`; change behaviour there, not here.

## Architecture

- \`flags/<project>.yaml\`: source of truth. Flags control UI only, never authorization. States may hold \`allow\` and \`deny\` key lists (YAML only; the panel shows counts).
- \`switch.config.yaml\`: address, runtime (\`${runtime}\`), snapshot branch${cf ? ", Worker name," : ""} environments.
${cf ? `- \`src/index.ts\`: \`createSwitchWorker(snapshot, { instance })\` over \`.switch/snapshot.json\` and \`.switch/instance.json\` (generated, git-ignored). No logic. \`instance\` enables the panel.
- \`wrangler.jsonc\`: custom domain, \`workers_dev\` and \`preview_urls\` off, observability off.
` : ""}- \`.github/workflows/\`: thin callers of the engine's reusable workflows (check, publish, deploy, toggle, cleanup). Keep the pinned tag in sync with the \`@plunz/switch\` tarball in \`package.json\`.

## Commands

\`\`\`bash
pnpm install --frozen-lockfile
pnpm check     # ${cf ? "switch check, compile, tsc --noEmit, vitest" : "switch check, compile"}
${cf ? "pnpm dry-run   # build, then wrangler deploy --dry-run\n" : ""}\`\`\`

## Conventions

- Never commit tokens, token hashes, the GitHub App client secret, \`.dev.vars\`, or \`.switch/\`.
- Workflows: actions pinned by commit SHA, minimal \`permissions\`, untrusted values only through \`env:\`.
- Do not deploy or call Cloudflare from an agent; the owner sets the secrets.
`;
  return files;
}
