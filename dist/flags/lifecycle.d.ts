/**
 * Flag lifecycle findings, computed from the current files only (no history). Shared by
 * `switch check` and the panel state. Runtime-neutral; the clock is the caller's.
 */
import type { PanelFinding } from "../contract.js";
import type { FlagsFile } from "./parse.js";
/** True when `value` is a real calendar date written `YYYY-MM-DD`. */
export declare function isRealDate(value: string): boolean;
/** Today in UTC as `YYYY-MM-DD`. */
export declare function todayUtc(now: Date): string;
/** Findings of one flag at `today` (`YYYY-MM-DD`, UTC). Permanent flags never have any. */
export declare function flagFindings(file: FlagsFile, flag: string, today: string): PanelFinding[];
/** Segments of a file that no `allow` or `deny` references. Sorted. */
export declare function unusedSegments(file: FlagsFile): string[];
export interface LifecycleReport {
    /** Expired flags with their date, sorted by flag name. */
    expired: {
        flag: string;
        expires: string;
    }[];
    /** Temporary or unclassified flags that are fully on everywhere, sorted. */
    readyToRemove: string[];
    /** Flags with no `lifetime`. */
    unclassified: number;
    unusedSegments: string[];
}
export declare function lifecycleReport(file: FlagsFile, today: string): LifecycleReport;
