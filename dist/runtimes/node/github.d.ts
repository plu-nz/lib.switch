/**
 * Reads one file of a GitHub branch through the Contents API with an ETag, so an unchanged file
 * costs a 304. Kept inside the Node runtime on purpose; the TypeScript backend SDK has a similar
 * reader (`src/backend`), and the two can be unified later. Never logs, never puts the token in an error.
 */
export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export interface BranchFileRequest {
    /** `owner/name`. */
    repository: string;
    branch: string;
    path: string;
    /** A token that can read the repository contents (read-only is enough); omit for a public repository. */
    token?: string | undefined;
    /** ETag of the last answer; an unchanged file answers `unchanged`. */
    etag?: string | undefined;
    fetch?: Fetch | undefined;
    /** Default `https://api.github.com`. */
    apiBase?: string | undefined;
}
export type BranchFileResult = {
    status: "changed";
    text: string;
    etag: string | undefined;
} | {
    status: "unchanged";
};
export declare function fetchBranchFile(request: BranchFileRequest): Promise<BranchFileResult>;
