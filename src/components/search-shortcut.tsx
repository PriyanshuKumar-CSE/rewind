"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Press "/" anywhere outside a text field to search. */
export function SearchShortcut() {
  const router = useRouter();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey)
        return;
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.closest("input, textarea, select, [role='dialog']")
      )
        return;
      event.preventDefault();
      const field = document.querySelector<HTMLInputElement>(
        "input[type='search'][name='q']:not([hidden])",
      );
      if (field && field.offsetParent !== null) field.focus();
      else router.push("/search");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);
  return null;
}
