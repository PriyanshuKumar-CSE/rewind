"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useRef, useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Subject } from "@/lib/data/academic";
import {
  RESOURCE_KIND_LABELS,
  RESOURCE_KINDS,
} from "@/lib/validation/resources";
import { MAX_QUERY_LENGTH, type SearchInput } from "@/lib/validation/search";

type Props = { input: SearchInput; subjects: Subject[] };

const ALL = "all";

/**
 * A GET form, so every search has a shareable URL. Changing a filter re-runs
 * the search straight away.
 */
export function SearchForm({ input, subjects }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [subject, setSubject] = useState(input.subjectId ?? ALL);
  const [kind, setKind] = useState(input.kind ?? ALL);

  const subjectItems = [
    { value: ALL, label: "All subjects" },
    ...subjects.map((s) => ({ value: s.id, label: s.name })),
  ];
  const kindItems = [
    { value: ALL, label: "All types" },
    ...RESOURCE_KINDS.map((k) => ({
      value: k,
      label: RESOURCE_KIND_LABELS[k],
    })),
  ];

  function submitSoon() {
    requestAnimationFrame(() => formRef.current?.requestSubmit());
  }

  return (
    <Form
      ref={formRef}
      action="/search"
      role="search"
      className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-10"
    >
      <div className="flex w-full max-w-xl flex-1 items-center gap-3 border-b border-border pb-2.5 transition-colors focus-within:border-primary">
        <button
          type="submit"
          aria-label="Search"
          className="shrink-0 text-muted-foreground transition-colors hover:text-primary focus-visible:text-primary focus-visible:outline-none"
        >
          <Search aria-hidden className="size-4.5" />
        </button>
        <label htmlFor="search-query" className="sr-only">
          Search your library
        </label>
        <input
          id="search-query"
          name="q"
          type="search"
          defaultValue={input.query}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="Search notes and past papers, e.g. lossless decomposition"
          autoFocus={!input.query}
          className="w-full min-w-0 bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-[0.95rem]"
        />
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-6 sm:pb-1.5">
        <input
          type="hidden"
          name="subject"
          value={subject === ALL ? "" : subject}
        />
        <Select
          value={subject}
          items={subjectItems}
          onValueChange={(value) => {
            setSubject(value ?? ALL);
            submitSoon();
          }}
        >
          <SelectTrigger
            aria-label="Subject"
            className="h-auto w-auto gap-1.5 border-0 bg-transparent px-0 py-1 text-sm text-muted-foreground shadow-none transition-colors hover:text-foreground focus-visible:ring-0 data-[popup-open]:text-foreground dark:bg-transparent dark:hover:bg-transparent"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent
            align="start"
            alignItemWithTrigger={false}
            className="min-w-44"
          >
            {subjectItems.map((item) => (
              <SelectItem
                key={item.value}
                value={item.value}
                className="focus:bg-primary/15 focus:text-foreground data-[highlighted]:bg-primary/15 data-[highlighted]:text-foreground data-[selected]:text-primary"
              >
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <input type="hidden" name="kind" value={kind === ALL ? "" : kind} />
        <Select
          value={kind}
          items={kindItems}
          onValueChange={(value) => {
            setKind(value ?? ALL);
            submitSoon();
          }}
        >
          <SelectTrigger
            aria-label="Type"
            className="h-auto w-auto gap-1.5 border-0 bg-transparent px-0 py-1 text-sm text-muted-foreground shadow-none transition-colors hover:text-foreground focus-visible:ring-0 data-[popup-open]:text-foreground dark:bg-transparent dark:hover:bg-transparent"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent
            align="start"
            alignItemWithTrigger={false}
            className="min-w-40"
          >
            {kindItems.map((item) => (
              <SelectItem
                key={item.value}
                value={item.value}
                className="focus:bg-primary/15 focus:text-foreground data-[highlighted]:bg-primary/15 data-[highlighted]:text-foreground data-[selected]:text-primary"
              >
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </Form>
  );
}
