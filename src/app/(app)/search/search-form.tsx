"use client";

import { Search } from "lucide-react";
import Form from "next/form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { Subject } from "@/lib/data/academic";
import { MAX_QUERY_LENGTH, type SearchInput } from "@/lib/validation/search";
import {
  RESOURCE_KIND_LABELS,
  RESOURCE_KINDS,
} from "@/lib/validation/resources";

type Props = { input: SearchInput; subjects: Subject[] };

/**
 * A GET form, so every search has a shareable URL and works without
 * JavaScript. Changing a filter re-runs the search straight away.
 */
export function SearchForm({ input, subjects }: Props) {
  const submitOnChange = (event: React.ChangeEvent<HTMLSelectElement>) =>
    event.currentTarget.form?.requestSubmit();

  return (
    <Form action="/search" role="search" className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label htmlFor="search-query" className="sr-only">
          Search your library
        </label>
        <Input
          id="search-query"
          name="q"
          type="search"
          defaultValue={input.query}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="Search notes and past papers, e.g. lossless decomposition"
          autoFocus={!input.query}
          className="h-10"
        />
        <Button type="submit" size="lg" className="h-10">
          <Search aria-hidden />
          Search
        </Button>
      </div>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
          <label htmlFor="search-subject" className="sr-only">
            Subject
          </label>
          <NativeSelect
            id="search-subject"
            name="subject"
            defaultValue={input.subjectId ?? ""}
            onChange={submitOnChange}
          >
            <option value="">All subjects</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">
          <label htmlFor="search-kind" className="sr-only">
            Type
          </label>
          <NativeSelect
            id="search-kind"
            name="kind"
            defaultValue={input.kind ?? ""}
            onChange={submitOnChange}
          >
            <option value="">All types</option>
            {RESOURCE_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {RESOURCE_KIND_LABELS[kind]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
    </Form>
  );
}
