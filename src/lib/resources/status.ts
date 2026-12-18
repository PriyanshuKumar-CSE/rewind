/** Unfinished items not updated for this long are treated as interrupted. */
export const STALLED_AFTER_MS = 3 * 60 * 1000;

type Tracked = { status: string; updatedAt: string };

/**
 * True when processing stopped part-way, usually because the tab that was
 * extracting the text was closed. Such items can be retried.
 */
export function isInterrupted(resource: Tracked, now: number): boolean {
  if (resource.status !== "processing" && resource.status !== "uploading")
    return false;
  return now - new Date(resource.updatedAt).getTime() > STALLED_AFTER_MS;
}

/** Adds the `interrupted` flag, evaluated at request time. */
export function withInterruptedFlag<T extends Tracked>(
  resources: T[],
  now: number = Date.now(),
): (T & { interrupted: boolean })[] {
  return resources.map((resource) => ({
    ...resource,
    interrupted: isInterrupted(resource, now),
  }));
}
