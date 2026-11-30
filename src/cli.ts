import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "./args.ts";
import { checkEnv, hasErrors, type Issue } from "./check.ts";
import { parseEnv } from "./env.ts";
import { parseSchema } from "./schema.ts";
import { scanDirectory, type Finding } from "./scan.ts";

const { positional, flags } = parseArgs(process.argv.slice(2));
const command = positional[0] ?? "help";
const json = flags.has("json");

if (command === "help" || flags.has("help")) {
  printHelp();
  process.exit(0);
}

if (command === "check") {
  const schemaPath = resolve(String(flags.get("schema") ?? "envguard.config.json"));
  const envPath = resolve(String(flags.get("env") ?? ".env"));
  const exampleFlag = flags.get("example");
  let issues: Issue[];
  try {
    const schema = parseSchema(await readFile(schemaPath, "utf8"));
    const env = parseEnv(await readFile(envPath, "utf8"));
    const example =
      typeof exampleFlag === "string" ? parseEnv(await readFile(resolve(exampleFlag), "utf8")) : undefined;
    issues = checkEnv(schema, env, example);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Check failed.";
    console.error(message);
    process.exit(2);
  }
  emit(issues);
  process.exit(hasErrors(issues) ? 1 : 0);
}

if (command === "scan") {
  const root = resolve(positional[1] ?? ".");
  let findings: Finding[];
  try {
    findings = await scanDirectory(root);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scan failed.";
    console.error(message);
    process.exit(2);
  }
  if (json) {
    console.log(JSON.stringify({ findings }, null, 2));
  } else if (findings.length === 0) {
    console.log("No committed secrets found.");
  } else {
    for (const finding of findings) {
      console.log(`${finding.file}:${finding.line}  ${finding.rule}  ${finding.message}`);
    }
    console.log(`${findings.length} finding${findings.length === 1 ? "" : "s"}. Values are not printed.`);
  }
  process.exit(findings.length > 0 ? 1 : 0);
}

console.error(`Unknown command: ${command}`);
printHelp();
process.exit(2);

function emit(issues: Issue[]): void {
  if (json) {
    console.log(JSON.stringify({ issues }, null, 2));
    return;
  }
  if (issues.length === 0) {
    console.log("Environment matches the schema.");
    return;
  }
  for (const issue of issues) {
    const where = issue.line ? `:${issue.line}` : "";
    console.log(`${issue.severity} ${issue.code} ${issue.name ?? ""}${where}  ${issue.message}`.replace("  ", " "));
  }
}

function printHelp(): void {
  console.log(`envguard check --schema envguard.config.json --env .env [--example .env.example] [--json]
envguard scan [directory] [--json]

check compares an env file with a declared schema.
scan looks for committed credentials and prints the file, line, and rule. It does not print the secret.`);
}
