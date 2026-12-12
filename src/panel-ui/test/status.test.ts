import { describe, expect, it } from "vitest";
import { stepper, tone } from "../src/status.js";
import type { ChangeStatus } from "../src/store.js";

const direct = (step: ChangeStatus["step"]): ChangeStatus => ({ route: "direct", step });
const states = (step: ChangeStatus["step"]) => stepper(direct(step))?.map((s) => s.state);

describe("status stepper", () => {
  it("maps committing to Commit", () => expect(states("committing")).toEqual(["current", "todo", "todo"]));
  it("maps waiting for and running deploy to Deploy", () => {
    expect(states("waitingDeploy")).toEqual(["done", "current", "todo"]);
    expect(states("deploying")).toEqual(["done", "current", "todo"]);
  });
  it("maps propagating to Live in progress", () => expect(states("propagating")).toEqual(["done", "done", "current"]));
  it("maps live to all done", () => expect(states("live")).toEqual(["done", "done", "done"]));
  it("maps failed to a failed Deploy", () => expect(states("failed")).toEqual(["done", "failed", "todo"]));
  it("maps timeout to Live in progress, as a warning", () => {
    expect(states("timeout")).toEqual(["done", "done", "current"]);
    expect(tone(direct("timeout"))).toBe("warning");
  });
  it("names the three steps in order", () => expect(stepper(direct("live"))?.map((s) => s.key)).toEqual(["commit", "deploy", "live"]));
  it("has no stepper for an opened pull request", () => {
    expect(stepper({ route: "pull_request", step: "opened", pullRequest: { number: 3, url: "u" } })).toBeUndefined();
  });
  it("tones: live ok, failed danger, the rest neutral", () => {
    expect(tone(direct("live"))).toBe("ok");
    expect(tone(direct("failed"))).toBe("danger");
    expect(tone(direct("deploying"))).toBe("neutral");
  });
});
