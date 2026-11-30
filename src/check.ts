import type { EnvEntry } from "./env.ts";
import type { Schema, VarSpec, VarType } from "./schema.ts";

export type Issue = {
  severity: "error" | "warning";
  code: string;
  message: string;
  name?: string;
  line?: number;
};

const PLACEHOLDER =
  /^(changeme|change[-_]?me|secret|password|todo|fixme|xxx+|your[-_].*|replace[-_]?me|insert[-_]?key|example|sample|<[^>]+>)$/i;

export function checkEnv(
  schema: Schema,
  env: Map<string, EnvEntry>,
  example?: Map<string, EnvEntry>,
): Issue[] {
  const issues: Issue[] = [];
  const known = new Set(schema.vars.map((spec) => spec.name));

  for (const spec of schema.vars) {
    const entry = env.get(spec.name);
    if (spec.required && !entry) {
      issues.push({
        severity: "error",
        code: "missing",
        name: spec.name,
        message: `${spec.name} is required and missing.`,
      });
      continue;
    }
    if (!entry) continue;
    if (spec.required && entry.value.length === 0) {
      issues.push({
        severity: "error",
        code: "empty",
        name: spec.name,
        line: entry.line,
        message: `${spec.name} is required and empty.`,
      });
      continue;
    }
    if (entry.value.length > 0) {
      const typeIssue = validateValue(spec, entry);
      if (typeIssue) issues.push(typeIssue);
    }
    if (spec.secret && entry.value.length > 0 && PLACEHOLDER.test(entry.value)) {
      issues.push({
        severity: "error",
        code: "placeholder-secret",
        name: spec.name,
        line: entry.line,
        message: `${spec.name} still has a placeholder value.`,
      });
    }
  }

  for (const [name, entry] of env) {
    if (known.has(name)) continue;
    issues.push({
      severity: "warning",
      code: "unknown",
      name,
      line: entry.line,
      message: `${name} is set but not declared in the schema.`,
    });
  }

  if (example) {
    for (const spec of schema.vars) {
      if (!spec.required) continue;
      if (!example.has(spec.name)) {
        issues.push({
          severity: "warning",
          code: "example-missing",
          name: spec.name,
          message: `${spec.name} is required but absent from the example file.`,
        });
      }
    }
    for (const spec of schema.vars) {
      if (!spec.secret) continue;
      const sample = example.get(spec.name);
      if (!sample || sample.value.length === 0 || PLACEHOLDER.test(sample.value)) continue;
      issues.push({
        severity: "error",
        code: "example-secret",
        name: spec.name,
        line: sample.line,
        message: `${spec.name} in the example file looks like a real secret. Use an empty value or a placeholder.`,
      });
    }
  }

  return issues;
}

function validateValue(spec: VarSpec, entry: EnvEntry): Issue | undefined {
  if (spec.enum && !spec.enum.includes(entry.value)) {
    return {
      severity: "error",
      code: "enum",
      name: spec.name,
      line: entry.line,
      message: `${spec.name} must be one of: ${spec.enum.join(", ")}.`,
    };
  }
  if (!spec.type || spec.type === "string") return undefined;
  if (!valueMatches(spec.type, entry.value)) {
    return {
      severity: "error",
      code: "type",
      name: spec.name,
      line: entry.line,
      message: `${spec.name} must be a ${spec.type}.`,
    };
  }
  return undefined;
}

function valueMatches(type: VarType, value: string): boolean {
  if (type === "number") return /^-?\d+(\.\d+)?$/.test(value);
  if (type === "port") {
    if (!/^\d+$/.test(value)) return false;
    const port = Number(value);
    return port >= 1 && port <= 65535;
  }
  if (type === "boolean") return /^(true|false|1|0|yes|no)$/i.test(value);
  if (type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (type === "url") {
    try {
      const url = new URL(value);
      return url.protocol.length > 1;
    } catch {
      return false;
    }
  }
  return true;
}

export function hasErrors(issues: Issue[]): boolean {
  return issues.some((issue) => issue.severity === "error");
}
