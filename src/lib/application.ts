export type ApplicationField = {
  id: string;
  label: string;
  type: "text" | "email" | "textarea" | "number";
  required: boolean;
};

export function validateFields(input: unknown): ApplicationField[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 30) return null;
  const fields: ApplicationField[] = [];
  const ids = new Set<string>();

  for (const field of input) {
    if (
      !field ||
      typeof field !== "object" ||
      !("id" in field) ||
      !("label" in field) ||
      !("type" in field) ||
      !("required" in field)
    ) {
      return null;
    }
    const { id, label, type, required } = field as Record<string, unknown>;
    if (
      typeof id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,50}$/.test(id) ||
      ids.has(id) ||
      typeof label !== "string" ||
      !label.trim() ||
      label.length > 160 ||
      !["text", "email", "textarea", "number"].includes(String(type)) ||
      typeof required !== "boolean"
    ) {
      return null;
    }
    ids.add(id);
    fields.push({ id, label: label.trim(), type: type as ApplicationField["type"], required });
  }
  return fields;
}

export function parseStoredFields(serialized: string): ApplicationField[] {
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error("The saved application form contains invalid question data.");
  }
  const fields = validateFields(value);
  if (!fields) throw new Error("The saved application form contains invalid question data.");
  return fields;
}

export function parseStoredAnswers(serialized: string): Record<string, string> {
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error("The saved application response contains invalid answer data.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The saved application response contains invalid answer data.");
  }
  const answers: Record<string, string> = {};
  for (const [key, answer] of Object.entries(value)) {
    if (typeof answer !== "string") throw new Error("The saved application response contains invalid answer data.");
    answers[key] = answer;
  }
  return answers;
}

export function validEmail(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  );
}
