/** Validation failure with one message per problem. Shared by the compiler and the panel server. */
export declare class CompileError extends Error {
    readonly problems: string[];
    constructor(problems: string[]);
}
