import { z } from "zod";

import { RESOURCE_KINDS, type ResourceKind } from "./resources";

export const MAX_QUERY_LENGTH = 200;

export type SearchInput = {
  query: string;
  subjectId: string | null;
  kind: ResourceKind | null;
};

type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

const uuid = z.uuid();
const kind = z.enum(RESOURCE_KINDS);

/**
 * Reads search filters from the URL. Anything invalid (a hand-edited subject
 * id, an unknown kind) is dropped rather than shown as an error.
 */
export function parseSearchParams(params: RawParams): SearchInput {
  const query = (first(params.q) ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUERY_LENGTH);
  const subject = uuid.safeParse(first(params.subject));
  const parsedKind = kind.safeParse(first(params.kind));
  return {
    query,
    subjectId: subject.success ? subject.data : null,
    kind: parsedKind.success ? parsedKind.data : null,
  };
}
