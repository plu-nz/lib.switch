import { PANEL_CALLBACK_PATH } from "../contract.js";
import { CompileError } from "./compile.js";

/**
 * GitHub App registration by URL. The parameter names come from "Registering a GitHub App using URL
 * parameters", https://docs.github.com/en/apps/sharing-github-apps/registering-a-github-app-using-url-parameters
 * (read 2026-12-11): `name`, `description`, `url`, `callback_urls[]`, `request_oauth_on_install`,
 * `public`, `webhook_active`, and permissions as `<permission>=<read|write>`. The page documents the
 * base URLs https://github.com/settings/apps/new (personal) and
 * https://github.com/organizations/ORGANIZATION/settings/apps/new (organization). It lists no parameter
 * for "Expire user authorization tokens", so the next steps tell the owner to keep that option on.
 */
export const APP_PERMISSIONS: Readonly<Record<string, "read" | "write">> = {
  actions: "read",
  contents: "write",
  metadata: "read",
  pull_requests: "write",
};

export interface GithubAppInput {
  /** Organization login, or undefined for a personal account. */
  org: string | undefined;
  /** Public origin of the instance, `https://host`. */
  address: string;
  name?: string | undefined;
}

const ORG_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37})$/;
/** GitHub limits App names to 34 characters. */
const NAME_MAX = 34;

export function githubAppUrl(input: GithubAppInput): { url: string; name: string } {
  const problems: string[] = [];
  let origin: URL | undefined;
  try {
    origin = new URL(input.address);
  } catch {
    // reported below
  }
  if (!origin || origin.protocol !== "https:" || origin.pathname !== "/" || origin.search !== "" || origin.hash !== "") {
    problems.push(`address "${input.address}" must be an https origin such as https://flags.example.com`);
  }
  if (input.org !== undefined && !ORG_RE.test(input.org)) problems.push(`invalid organization "${input.org}"`);
  const name = (input.name ?? `Switch ${origin?.host ?? ""}`).trim();
  if (name === "" || name.length > NAME_MAX) problems.push(`--name must be 1 to ${NAME_MAX} characters`);
  if (problems.length > 0 || !origin) throw new CompileError(problems);

  const base = origin.origin;
  const params: [string, string][] = [
    ["name", name],
    ["description", "Switch panel: edits the feature flags of this instance as the signed-in user."],
    ["url", base],
    ["callback_urls[]", `${base}${PANEL_CALLBACK_PATH}`],
    ["request_oauth_on_install", "false"],
    ["public", "false"],
    ["webhook_active", "false"],
    ...Object.entries(APP_PERMISSIONS),
  ];
  const query = params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  const root =
    input.org === undefined
      ? "https://github.com/settings/apps/new"
      : `https://github.com/organizations/${input.org}/settings/apps/new`;
  return { url: `${root}?${query}`, name };
}

export function githubAppNextSteps(repository: string | undefined): string {
  const repo = repository ?? "the instance repository";
  return `Next steps:
  1. Open the URL above, check the form, and register the App.
  2. On the App page, keep "Expire user authorization tokens" enabled (there is no URL parameter for it) and leave webhooks off.
  3. Copy the Client ID, then "Generate a new client secret" and copy it. The secret is shown once.
  4. "Install App" on ${repo} only (choose "Only select repositories").
  5. Run \`pnpm exec switch provision --panel\`; it asks for the Client ID and the secret (the secret is never echoed or written to disk) and sets the Worker secrets.
`;
}
