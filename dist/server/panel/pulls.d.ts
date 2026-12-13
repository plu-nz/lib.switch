/**
 * Accepting (merging), updating, and discarding (closing) the pull requests the panel opened. Every call
 * acts with the signed-in user's token; the panel never merges anything that is not a `switch`-labelled
 * pull request from a `switch/` branch of the instance repository into `main`.
 */
import { type InstanceData, type PanelPullPreview, type PanelPullResult } from "../../contract.js";
import { type RepoApi } from "./github.js";
export interface PullContext {
    api: RepoApi;
    instance: InstanceData;
    /** Public GitHub origin, for the link to the merge commit. */
    web: string;
    /** Waits while GitHub computes whether a pull request is mergeable. */
    wait: (ms: number) => Promise<void>;
}
/** `GET /panel/api/pulls/<number>`. */
export declare function previewPull(ctx: PullContext, number: number): Promise<PanelPullPreview>;
/** `POST /panel/api/pulls/<number>/update`. */
export declare function updatePull(ctx: PullContext, number: number, sha: string): Promise<PanelPullResult>;
/** `POST /panel/api/pulls/<number>/close`. */
export declare function closePull(ctx: PullContext, number: number, sha: string): Promise<PanelPullResult>;
/** `POST /panel/api/pulls/<number>/merge`: updates a conflicting branch first when the replay is clean. */
export declare function mergePull(ctx: PullContext, number: number, sha: string): Promise<PanelPullResult>;
