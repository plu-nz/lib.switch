/**
 * Minimal GitHub REST client over an injectable `fetch`. It never logs. Every call carries the
 * signed-in user's token, so commits and pull requests are authored by that user.
 */
export declare const GITHUB_API = "https://api.github.com";
export declare const GITHUB_WEB = "https://github.com";
export type Fetch = typeof fetch;
export declare class GithubError extends Error {
    readonly status: number;
    readonly detail: string;
    constructor(status: number, detail: string);
}
/** The panel error a GitHub failure maps to. */
export type GithubFailure = "unauthorized" | "forbidden" | "not_found" | "conflict" | "invalid" | "upstream";
export declare function failureOf(error: GithubError): GithubFailure;
/** True when GitHub rejected a commit because of branch protection or repository rules. */
export declare function isProtectionRejection(error: GithubError): boolean;
export interface Github {
    /** Calls the API and returns the parsed JSON (undefined for 204); throws `GithubError`. */
    json<T = unknown>(method: string, path: string, body?: unknown): Promise<T>;
}
export declare function createGithub(fetchImpl: Fetch, token: string, api?: string): Github;
export interface RepoFile {
    sha: string;
    text: string;
}
export type MergeMethod = "squash" | "merge" | "rebase";
export interface RepoPull {
    number: number;
    title: string;
    url: string;
    state: string;
    merged: boolean;
    /** False when GitHub knows the pull request conflicts with its base; null while it is still computing. */
    mergeable: boolean | null;
    labels: string[];
    base: string;
    head: {
        ref: string;
        sha: string;
        repository: string;
    };
}
export interface RepoApi {
    repo(): Promise<{
        permissions: {
            push: boolean;
        };
    }>;
    /** Commit SHA the branch points at. */
    head(branch: string): Promise<string>;
    /** Files of a directory at a ref: name and blob sha. Empty when the directory does not exist. */
    list(dir: string, ref: string): Promise<{
        name: string;
        sha: string;
    }[]>;
    /** Reads a file at a ref; undefined when it does not exist. */
    read(path: string, ref: string): Promise<RepoFile | undefined>;
    /** Creates or updates a file on a branch (the blob `sha` is required to update). */
    put(args: {
        path: string;
        branch: string;
        message: string;
        text: string;
        sha?: string | undefined;
    }): Promise<{
        sha: string;
        commit: {
            sha: string;
            url: string;
        };
    }>;
    createBranch(branch: string, fromSha: string): Promise<void>;
    openPullRequest(args: {
        title: string;
        body: string;
        head: string;
        base: string;
    }): Promise<{
        number: number;
        url: string;
    }>;
    /** Adds a label to an issue or pull request, creating the label when it is missing. */
    label(number: number, label: string): Promise<void>;
    openPullRequestsWithLabel(label: string): Promise<{
        number: number;
        title: string;
        url: string;
        author: string;
        createdAt: string;
        sha: string;
    }[]>;
    /** One pull request with the fields the panel checks before it accepts or discards it. */
    pull(number: number): Promise<RepoPull>;
    /** Files a pull request changes (first 100). */
    pullFiles(number: number): Promise<{
        path: string;
        status: string;
    }[]>;
    /** Merges with the user's token; the merge only happens when the head is still `sha`. Resolves to the merge commit. */
    mergePull(number: number, args: {
        sha: string;
        method: MergeMethod;
        title: string;
    }): Promise<{
        sha: string;
    }>;
    closePull(number: number): Promise<void>;
    /** The commit where `head` branched off `base`. */
    mergeBase(base: string, head: string): Promise<string>;
    /**
     * Points `branch` at one new commit whose tree is the tree of commit `onto` with `files` written, and whose
     * only parent is `onto`: blob, tree, commit, then a forced ref update (one atomic step on the branch).
     * Resolves to the new commit.
     */
    rewriteBranch(args: {
        branch: string;
        onto: string;
        message: string;
        files: {
            path: string;
            text: string;
        }[];
    }): Promise<string>;
    /**
     * Commits `files` (several paths in one commit) on top of `onto` and moves `branch` to it, which must still
     * point at `onto`: blob, tree, commit, then a non-forced ref update. A branch that moved since fails with a
     * 409 `GithubError`, so a stale read never overwrites a newer change. `blobs` maps each path to its blob SHA.
     */
    commitFiles(args: {
        branch: string;
        onto: string;
        message: string;
        files: {
            path: string;
            text: string;
        }[];
    }): Promise<{
        commit: {
            sha: string;
            url: string;
        };
        blobs: Record<string, string>;
    }>;
    deleteBranch(branch: string): Promise<void>;
    deployRuns(workflow: string, sha: string): Promise<{
        id: number;
        status: string;
        conclusion: string | null;
        url: string;
        createdAt: string;
    }[]>;
}
export declare function repoApi(gh: Github, repository: string): RepoApi;
