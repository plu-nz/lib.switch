export interface SegmentDef {
    description: string;
    keys: string[];
}
/** Segment name to definition. */
export type Segments = Record<string, SegmentDef>;
/** True for an `allow`/`deny` item that is a segment reference candidate (it starts with `@`). */
export declare function isReference(item: string): boolean;
export interface ExpandedList {
    /** Distinct keys, in order of first appearance (callers sort). */
    keys: string[];
    /** Names (without `@`) of the segments referenced, sorted and distinct. */
    segments: string[];
    /** For a key reached only through segments: the segments it came from. */
    via: Map<string, string[]>;
    problems: string[];
}
/** Expands the segment references of one `allow` or `deny` list. `label` names the list in messages. */
export declare function expandList(label: string, items: readonly string[] | undefined, segments: Segments | undefined): ExpandedList;
export interface ExpandedState {
    allow: string[];
    deny: string[];
    allowSegments: string[];
    denySegments: string[];
    /** Problems of references, sizes, and overlap, each starting with the list or key concerned. */
    problems: string[];
}
/** Expands both lists of a state and checks that no key is in both. */
export declare function expandState(state: {
    allow?: readonly string[];
    deny?: readonly string[];
}, segments: Segments | undefined): ExpandedState;
