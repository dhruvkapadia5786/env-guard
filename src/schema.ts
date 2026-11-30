export type VarType = "string" | "number" | "port" | "url" | "boolean" | "email";

export type VarSpec = {
  name: string;
  type?: VarType;
  required?: boolean;
  secret?: boolean;
  enum?: string[];
  description?: string;
};

export type Schema = {
  vars: VarSpec[];
};

export function parseSchema(text: string): Schema {
  const parsed = JSON.parse(text) as { vars?: unknown };
  if (!parsed || !Array.isArray(parsed.vars)) {
    throw new Error("Schema must be a JSON object with a vars array.");
  }

  const vars: VarSpec[] = parsed.vars.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new Error(`vars[${index}] must be an object.`);
    }
    const record = item as Record<string, unknown>;
    if (typeof record.name !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(record.name)) {
      throw new Error(`vars[${index}].name must be an environment variable name.`);
    }
    const spec: VarSpec = { name: record.name };
    if (record.type !== undefined) {
      if (!["string", "number", "port", "url", "boolean", "email"].includes(String(record.type))) {
        throw new Error(`vars[${index}].type is not supported.`);
      }
      spec.type = record.type as VarType;
    }
    if (record.required !== undefined) spec.required = Boolean(record.required);
    if (record.secret !== undefined) spec.secret = Boolean(record.secret);
    if (record.description !== undefined) spec.description = String(record.description);
    if (record.enum !== undefined) {
      if (!Array.isArray(record.enum) || record.enum.some((value) => typeof value !== "string")) {
        throw new Error(`vars[${index}].enum must be an array of strings.`);
      }
      spec.enum = record.enum as string[];
    }
    return spec;
  });

  return { vars };
}
