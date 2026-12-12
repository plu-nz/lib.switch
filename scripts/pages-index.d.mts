export const PROJECT: string;
export interface IndexFile {
  name: string;
  url: string;
  sha256: string;
}
export function flattenReleases(data: unknown): Record<string, unknown>[];
export function collectFiles(
  releases: Record<string, unknown>[],
  fetchText: (url: string) => Promise<string>,
): Promise<IndexFile[]>;
export function renderIndexes(files: IndexFile[], requiresPython?: string): Record<string, string>;
export function buildIndex(
  releases: Record<string, unknown>[],
  outdir: string,
  options?: { requiresPython?: string | undefined; fetchText?: ((url: string) => Promise<string>) | undefined },
): Promise<IndexFile[]>;
