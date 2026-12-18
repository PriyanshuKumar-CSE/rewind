/** Where to land after signing in. */
export const HOME_PATH = "/today";

/**
 * A same-site path to return to after signing in, or the home page. Rejects
 * anything that could leave the site ("//evil.com", "/\\evil.com", URLs).
 */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || value.length > 300) return HOME_PATH;
  if (!value.startsWith("/") || value.startsWith("//")) return HOME_PATH;
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value)) return HOME_PATH;
  if (
    value === "/" ||
    value.startsWith("/login") ||
    value.startsWith("/signup")
  )
    return HOME_PATH;
  return value;
}
