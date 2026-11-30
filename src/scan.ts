import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative } from "node:path";

export type Finding = {
  rule: string;
  file: string;
  line: number;
  message: string;
};

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".next",
  "out",
]);

const SKIP_FILES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "npm-shrinkwrap.json",
]);

const RULES: { id: string; message: string; pattern: RegExp }[] = [
  {
    id: "aws-access-key",
    message: "AWS access key id",
    pattern: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    id: "github-token",
    message: "GitHub token",
    pattern: /\b(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}\b/g,
  },
  {
    id: "private-key",
    message: "private key block",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  },
  {
    id: "database-url",
    message: "database URL with credentials",
    pattern: /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql):\/\/[^\s:/]+:[^\s@]+@[^\s]+/gi,
  },
  {
    id: "stripe-live-key",
    message: "Stripe live secret key",
    pattern: /\bsk_live_[A-Za-z0-9]{16,}\b/g,
  },
];

const ALLOWED = new Set(["AKIAIOSFODNN7EXAMPLE"]);

const MAX_BYTES = 700_000;

export async function scanDirectory(root: string): Promise<Finding[]> {
  const files: string[] = [];
  await walk(root, files);
  const findings: Finding[] = [];

  for (const file of files) {
    const info = await stat(file);
    if (!info.isFile() || info.size > MAX_BYTES || info.size === 0) continue;
    const buffer = await readFile(file);
    if (buffer.includes(0)) continue;
    const text = buffer.toString("utf8");
    const lines = text.split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const rule of RULES) {
        rule.pattern.lastIndex = 0;
        const matches = line.matchAll(rule.pattern);
        for (const match of matches) {
          const value = match[0];
          if (ALLOWED.has(value)) continue;
          findings.push({
            rule: rule.id,
            file: relative(root, file) || file,
            line: index + 1,
            message: rule.message,
          });
        }
      }
    });
  }

  return findings;
}

async function walk(dir: string, out: string[]): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      await walk(join(dir, entry.name), out);
      continue;
    }
    if (!entry.isFile() || SKIP_FILES.has(entry.name)) continue;
    out.push(join(dir, entry.name));
  }
}
