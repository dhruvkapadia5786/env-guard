import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { scanDirectory } from "../src/scan.ts";

test("reports a credential without copying it into the result", async () => {
  const root = await mkdtemp(join(tmpdir(), "envguard-"));
  const secret = "mongodb+srv://app:s3cr3t-value@cluster.example.net/app";
  await writeFile(join(root, "config.js"), `export const uri = "${secret}";\n`);
  await mkdir(join(root, "node_modules"));
  await writeFile(join(root, "node_modules", "ignored.js"), `const uri = "${secret}";\n`);

  const findings = await scanDirectory(root);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "database-url");
  assert.equal(findings[0].file, "config.js");
  assert.equal(JSON.stringify(findings).includes(secret), false);
});

test("ignores the documented AWS example key", async () => {
  const root = await mkdtemp(join(tmpdir(), "envguard-"));
  await writeFile(join(root, "docs.txt"), "example AKIAIOSFODNN7EXAMPLE\n");
  const findings = await scanDirectory(root);
  assert.equal(findings.length, 0);
});
