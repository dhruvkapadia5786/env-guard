# envguard

Fail a build when environment variables drift from a schema, or when a credential is committed.

Services usually break for a boring reason: production is missing `DATABASE_URL`, or a connection string was copied into a file that git tracks. envguard checks both before the process starts.

## What it does

`envguard check` reads a JSON schema and an env file.

- A required name that is missing or empty is an error.
- `port`, `url`, `number`, `boolean`, `email`, and `enum` are checked.
- A secret that is still `changeme`, `password`, or a similar placeholder is an error.
- A secret in `.env.example` that is not empty or a placeholder is an error.
- A name that is set but not declared is a warning.

`envguard scan` walks a directory and reports files that contain credential shapes: cloud access key ids, GitHub tokens, private key blocks, database URLs with a username and password, and live Stripe secret keys. The command prints the file, the line, and the rule. It does not print the value. `node_modules`, lockfiles, and the public AWS example key are skipped.

## Schema

`envguard.config.json`

```json
{
  "vars": [
    { "name": "DATABASE_URL", "required": true, "type": "url", "secret": true },
    { "name": "PORT", "required": true, "type": "port" },
    { "name": "LOG_LEVEL", "required": false, "enum": ["info", "warn", "error"] }
  ]
}
```

## Run

Node.js 22.18 or newer. There are no dependencies.

```bash
node --experimental-strip-types src/cli.ts check --schema envguard.config.json --env .env --example .env.example
node --experimental-strip-types src/cli.ts scan .
npm test
```

Exit `0` when check finds no errors and scan finds nothing. Exit `1` when it finds a problem. Exit `2` when the schema or the file cannot be read.

`--json` prints `{ "issues": [...] }` or `{ "findings": [...] }`.

## CI

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 22
- run: node --experimental-strip-types src/cli.ts check --schema envguard.config.json --env .env.example
- run: node --experimental-strip-types src/cli.ts scan .
```

Point `check` at the example file in CI when the real env file is injected by the runner and is not on disk. Point it at the real file in a deploy step that already has the environment written to a file.

## Limits

The scanner is a pattern check, not a full secret-management product. It will miss credentials that do not match these shapes, and it can flag a fixture that looks like a database URL. It does not rewrite git history. Removing a secret from the latest commit still leaves it in older commits.

## License

MIT
