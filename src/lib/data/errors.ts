import "server-only";

/** An expected failure whose message is safe to show to the user. */
export class DataError extends Error {}

export type DbError = { code?: string; message: string } | null;

/** Logs the database error code (never row contents) and throws a safe message. */
export function fail(scope: string, message: string, error: DbError): never {
  console.error(`[data/${scope}]`, message, {
    code: error?.code,
    reason: error?.message ?? "no matching row",
  });
  throw new DataError(message);
}
