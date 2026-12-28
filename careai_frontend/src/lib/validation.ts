import type { ZodTypeAny } from 'zod';

/** First message per field, or an empty object when the values are valid */
export function fieldErrors(schema: ZodTypeAny, values: unknown): Record<string, string> {
  const result = schema.safeParse(values);
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}
