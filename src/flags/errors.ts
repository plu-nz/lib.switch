/** Validation failure with one message per problem. Shared by the compiler and the panel server. */
export class CompileError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(problems.join("\n"));
    this.name = "CompileError";
    this.problems = problems;
  }
}
