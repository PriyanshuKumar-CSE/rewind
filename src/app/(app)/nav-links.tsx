"use client";

import {
  BookOpen,
  CalendarDays,
  FolderOpen,
  type LucideIcon,
  Search,
  Sun,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

type NavLink = {
  href: string;
  label: string;
  short?: string;
  icon: LucideIcon;
};

const LINKS: NavLink[] = [
  { href: "/today", label: "Dashboard", icon: Sun },
  { href: "/planner", label: "Study plan", short: "Plan", icon: CalendarDays },
  { href: "/library", label: "Library", icon: FolderOpen },
  { href: "/subjects", label: "Subjects", icon: BookOpen },
  { href: "/search", label: "Search", icon: Search },
];

type Variant = "header" | "tabs";

const isActive = (pathname: string | null, href: string) =>
  pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));

/**
 * Main navigation: links in the header on wider screens, a tab bar at the
 * bottom on phones. The active-page highlight reads the URL, so it renders
 * inside a Suspense boundary; the fallback is the same links, unhighlighted.
 */
export function NavLinks({
  highlightActive = false,
  variant = "header",
}: {
  highlightActive?: boolean;
  variant?: Variant;
}) {
  return highlightActive ? (
    <ActiveNavLinks variant={variant} />
  ) : (
    <Links pathname={null} variant={variant} />
  );
}

function ActiveNavLinks({ variant }: { variant: Variant }) {
  return <Links pathname={usePathname()} variant={variant} />;
}

function Links({
  pathname,
  variant,
}: {
  pathname: string | null;
  variant: Variant;
}) {
  return (
    <>
      {LINKS.map(({ href, label, short, icon: Icon }) => {
        const active = isActive(pathname, href);
        return variant === "tabs" ? (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 py-2 text-[0.7rem] font-medium",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon
              aria-hidden
              className="size-5"
              strokeWidth={active ? 2.25 : 1.75}
            />
            {short ?? label}
          </Link>
        ) : (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-3.5 py-2 font-medium whitespace-nowrap transition-colors hover:text-primary",
              active
                ? "bg-muted text-foreground dark:bg-transparent"
                : "text-muted-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </>
  );
}
