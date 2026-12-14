/** Reads the flags from main and the open pull requests for `GET /panel/api/state`. */
import { type InstanceData, type PanelDeploys, type PanelState } from "../../contract.js";
import type { RepoApi } from "./github.js";
export declare function loadState(api: RepoApi, instance: InstanceData, now?: () => Date): Promise<PanelState>;
export declare function loadDeploys(api: RepoApi, liveRevision: string, sha: string | null): Promise<PanelDeploys>;
