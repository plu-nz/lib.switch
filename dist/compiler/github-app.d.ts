/**
 * GitHub App registration by URL. The parameter names come from "Registering a GitHub App using URL
 * parameters", https://docs.github.com/en/apps/sharing-github-apps/registering-a-github-app-using-url-parameters
 * (read 2026-12-11): `name`, `description`, `url`, `callback_urls[]`, `request_oauth_on_install`,
 * `public`, `webhook_active`, and permissions as `<permission>=<read|write>`. The page documents the
 * base URLs https://github.com/settings/apps/new (personal) and
 * https://github.com/organizations/ORGANIZATION/settings/apps/new (organization). It lists no parameter
 * for "Expire user authorization tokens", so the next steps tell the owner to keep that option on.
 */
export declare const APP_PERMISSIONS: Readonly<Record<string, "read" | "write">>;
/** The read-only App that backends use to read the snapshot branch. It never signs anyone in. */
export declare const BACKEND_APP_PERMISSIONS: Readonly<Record<string, "read" | "write">>;
export interface GithubAppInput {
    /** Register the read-only backend App instead of the panel App. */
    backend?: boolean | undefined;
    /** Organization login, or undefined for a personal account. */
    org: string | undefined;
    /** Public origin of the instance, `https://host`. */
    address: string;
    name?: string | undefined;
}
export declare function githubAppUrl(input: GithubAppInput): {
    url: string;
    name: string;
};
export declare function githubAppNextSteps(repository: string | undefined, backend?: boolean): string;
