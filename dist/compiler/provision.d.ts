export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
export interface ProvisionInput {
    /** Cloudflare API token used for this run only. */
    apiToken: string;
    accountId: string;
    /** Worker script name. */
    workerName: string;
    /** Public address of the instance, `https://host`. */
    address: string;
    /** Every (project, environment) pair that needs a token. */
    pairs: readonly {
        project: string;
        environment: string;
    }[];
    /** `project/env` pairs whose token is replaced. */
    rotate: readonly string[];
    fetch: Fetch;
}
export interface ProvisionResult {
    /** True when the Worker does not exist yet, so no secret was touched. */
    workerMissing: boolean;
    zone?: string;
    created: {
        secretName: string;
        project: string;
        environment: string;
        token: string;
    }[];
    skipped: string[];
}
/** Candidate zone names for a host, longest first: `a.b.example.com` gives `a.b.example.com`, `b.example.com`, `example.com`. */
export declare function zoneCandidates(host: string): string[];
/**
 * Creates the Cloudflare side of an instance: checks the zone of the address, then sets one Worker
 * secret (the token hash) per project and environment that has none yet. Existing secrets are
 * skipped unless listed in `rotate`. Raw tokens are returned once and never stored.
 */
export declare function provision(input: ProvisionInput): Promise<ProvisionResult>;
