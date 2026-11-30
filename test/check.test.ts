import assert from "node:assert/strict";
import test from "node:test";
import { checkEnv } from "../src/check.ts";
import { parseEnv } from "../src/env.ts";
import { parseSchema } from "../src/schema.ts";

const schema = parseSchema(
  JSON.stringify({
    vars: [
      { name: "DATABASE_URL", required: true, type: "url", secret: true },
      { name: "PORT", required: true, type: "port" },
      { name: "LOG_LEVEL", required: false, enum: ["info", "warn", "error"] },
    ],
  }),
);

test("accepts a complete env file", () => {
  const env = parseEnv('DATABASE_URL="postgres://db.internal/app"\nPORT=4327\nLOG_LEVEL=info\n');
  const issues = checkEnv(schema, env);
  assert.equal(issues.length, 0);
});

test("reports a missing required variable and a bad port", () => {
  const env = parseEnv("PORT=70000\nLOG_LEVEL=verbose\n");
  const codes = checkEnv(schema, env).map((issue) => issue.code);
  assert.deepEqual(codes, ["missing", "type", "enum"]);
});

test("rejects a placeholder secret and a real secret in the example", () => {
  const env = parseEnv("DATABASE_URL=changeme\nPORT=4327\n");
  const example = parseEnv("DATABASE_URL=postgres://user:real-password@db.internal/app\nPORT=4327\n");
  const codes = checkEnv(schema, env, example).map((issue) => issue.code);
  assert.ok(codes.includes("placeholder-secret"));
  assert.ok(codes.includes("example-secret"));
});

test("warns when the env file has a key the schema does not declare", () => {
  const env = parseEnv("DATABASE_URL=postgres://db.internal/app\nPORT=4327\nEXTRA=1\n");
  const unknown = checkEnv(schema, env).find((issue) => issue.code === "unknown");
  assert.equal(unknown?.severity, "warning");
  assert.equal(unknown?.name, "EXTRA");
});
