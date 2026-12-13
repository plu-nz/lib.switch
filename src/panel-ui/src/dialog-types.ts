import type { PanelPullRequest } from "../../contract.js";
/** The dialog the page has open, with the target it applies to. */
export type Dialog =
  | { kind: "change"; project: string; flag: string; environment: string; enabled: boolean }
  | { kind: "createFlag"; project: string }
  | { kind: "describe"; project: string; flag: string }
  | { kind: "delete"; project: string; flag: string }
  | { kind: "createProject" }
  | { kind: "pull"; action: "accept" | "discard" | "update"; pr: PanelPullRequest };
