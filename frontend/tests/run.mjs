import { buildSync } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}
const entries = [
  ...walk("tests").filter((f) => f.endsWith(".test.ts")),
  ...walk("src/app").filter((f) => f.endsWith(".spec.ts")),
];
mkdirSync(".test-build", { recursive: true });
const outputs = entries.map((entry, i) => {
  const outfile = ".test-build/spec-" + i + ".mjs";
  buildSync({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
  });
  return outfile;
});
const result = spawnSync(
  process.execPath,
  [
    "--import",
    "@angular/compiler",
    "--test",
    "--test-concurrency=4",
    ...outputs,
  ],
  { stdio: "inherit", windowsHide: true },
);
process.exitCode = result.status || 0;
