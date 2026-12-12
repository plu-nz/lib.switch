/// <reference types="node" />
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildIndex, collectFiles, flattenReleases } from "../scripts/pages-index.mjs";

const HEX_A = "a".repeat(64);
const HEX_B = "b".repeat(64);
const HEX_C = "c".repeat(64);
const url = (tag: string, name: string) => `https://github.com/plu-nz/lib.switch/releases/download/${tag}/${name}`;
const asset = (tag: string, name: string, digest?: string) => ({
  name,
  browser_download_url: url(tag, name),
  ...(digest ? { digest } : {}),
});

// What `gh api --paginate --slurp .../releases` returns: an array of pages.
const releases = [
  [
    {
      tag_name: "v0.4.0-rc.1",
      draft: false,
      assets: [
        asset("v0.4.0-rc.1", "plunz-switch-0.4.0-rc.1.tgz", `sha256:${HEX_C}`),
        asset("v0.4.0-rc.1", "plunz_switch-0.4.0rc1-py3-none-any.whl", `sha256:${HEX_A.toUpperCase()}`),
        asset("v0.4.0-rc.1", "plunz_switch-0.4.0rc1-py3-none-any.whl.sha256"),
        asset("v0.4.0-rc.1", "plunz_switch-0.4.0rc1.tar.gz"),
        asset("v0.4.0-rc.1", "plunz_switch-0.4.0rc1.tar.gz.sha256"),
      ],
    },
    { tag_name: "v0.3.0-rc.2", draft: false, assets: [asset("v0.3.0-rc.2", "plunz-switch-0.3.0-rc.2.tgz")] },
    { tag_name: "v0.4.0", draft: true, assets: [asset("v0.4.0", "plunz_switch-0.4.0-py3-none-any.whl", `sha256:${HEX_B}`)] },
  ],
  [
    {
      tag_name: "v0.4.1",
      draft: false,
      assets: [asset("v0.4.1", "plunz_switch-0.4.1-py3-none-any.whl", `sha256:${HEX_B}`)],
    },
  ],
];
const fetchText = async (u: string): Promise<string> =>
  u.endsWith("1.tar.gz.sha256") ? `${HEX_C}  plunz_switch-0.4.0rc1.tar.gz\n` : "";

describe("pages index generator (dry run on a fake release list)", () => {
  it("flattens paged and plain release lists", () => {
    expect(flattenReleases(releases)).toHaveLength(4);
    expect(flattenReleases([{ a: 1 }])).toHaveLength(1);
    expect(() => flattenReleases({})).toThrow();
  });

  it("collects wheels and sdists of every published release, with hashes, and skips drafts and the tarball", async () => {
    const files = await collectFiles(flattenReleases(releases), fetchText);
    expect(files).toEqual([
      { name: "plunz_switch-0.4.0rc1-py3-none-any.whl", url: url("v0.4.0-rc.1", "plunz_switch-0.4.0rc1-py3-none-any.whl"), sha256: HEX_A },
      { name: "plunz_switch-0.4.0rc1.tar.gz", url: url("v0.4.0-rc.1", "plunz_switch-0.4.0rc1.tar.gz"), sha256: HEX_C },
      { name: "plunz_switch-0.4.1-py3-none-any.whl", url: url("v0.4.1", "plunz_switch-0.4.1-py3-none-any.whl"), sha256: HEX_B },
    ]);
  });

  it("writes PEP 503 pages that link to the release assets with #sha256= fragments", async () => {
    const out = mkdtempSync(join(tmpdir(), "switch-pages-"));
    await buildIndex(flattenReleases(releases), out, { fetchText });
    const root = readFileSync(join(out, "simple/index.html"), "utf8");
    expect(root).toContain('<a href="plunz-switch/">plunz-switch</a>');
    const project = readFileSync(join(out, "simple/plunz-switch/index.html"), "utf8");
    expect(project).toContain(
      `<a href="${url("v0.4.0-rc.1", "plunz_switch-0.4.0rc1-py3-none-any.whl")}#sha256=${HEX_A}" data-requires-python="&gt;=3.11">plunz_switch-0.4.0rc1-py3-none-any.whl</a>`,
    );
    expect(project).toContain(`#sha256=${HEX_B}`);
    expect(project).toContain(`#sha256=${HEX_C}`);
    expect(project).not.toContain("0.4.0-py3"); // the draft
    expect(project).not.toContain(".tgz");
    expect(readFileSync(join(out, "index.html"), "utf8")).toContain("simple/");
  });

  it("fails rather than publishing an empty index, an unhashed file, or a duplicated name", async () => {
    const out = mkdtempSync(join(tmpdir(), "switch-pages-"));
    await expect(buildIndex([], out, { fetchText })).rejects.toThrow(/empty index/);
    const bare = [{ draft: false, assets: [asset("v1", "plunz_switch-1-py3-none-any.whl")] }];
    await expect(collectFiles(bare, fetchText)).rejects.toThrow(/no digest/);
    const dup = [
      { draft: false, assets: [asset("v1", "plunz_switch-1-py3-none-any.whl", `sha256:${HEX_A}`)] },
      { draft: false, assets: [asset("v2", "plunz_switch-1-py3-none-any.whl", `sha256:${HEX_B}`)] },
    ];
    await expect(collectFiles(dup, fetchText)).rejects.toThrow(/more than one release/);
  });
});
