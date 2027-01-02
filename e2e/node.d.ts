// The little of Node the tests use: the repo leaves Node's types out.
declare module 'node:fs' {
  export function readFileSync(path: URL, encoding: 'utf8'): string;
}
declare const process: { env: Record<string, string | undefined> };
