"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/subjects", label: "Subjects" },
  { href: "/library", label: "Library" },
  { href: "/search", label: "Search" },
] as const;

/**
 * Main navigation. The active-page highlight reads the URL, so it renders
 * inside a Suspense boundary; the fallback is the same links, unhighlighted.
 */
export function NavLinks({
  highlightActive = false,
}: {
  highlightActive?: boolean;
}) {
  return highlightActive ? <ActiveNavLinks /> : <Links pathname={null} />;
}

function ActiveNavLinks() {
  return <Links pathname={usePathname()} />;
}

function Links({ pathname }: { pathname: string | null }) {
  return (
    <>
      {LINKS.map(({ href, label }) => {
        const active =
          pathname !== null &&
          (pathname === href || pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-2.5 py-1.5 font-medium hover:bg-muted",
              active ? "bg-muted text-foreground" : "text-muted-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </>
  );
}
