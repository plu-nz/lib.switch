/** The change engine: validates a panel change, edits the flags file, and commits it or opens a pull request. */
import { type InstanceData, type PanelChange, type PanelChangeResult } from "../../contract.js";
import { type RepoApi } from "./github.js";
import { PanelFailure } from "./failure.js";
export interface ChangeContext {
    api: RepoApi;
    instance: InstanceData;
    login: string;
    now: () => number;
}
/** Validates the body of `POST /panel/api/changes`. */
export declare function parseChange(body: unknown): PanelChange;
/** Maps a failed GitHub call to a panel failure. */
export declare function githubFailure(error: unknown): PanelFailure;
/** Applies one change. Throws `PanelFailure`. */
export declare function applyChange(ctx: ChangeContext, change: PanelChange): Promise<PanelChangeResult>;
