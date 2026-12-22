import Link from "next/link";
import { Suspense } from "react";

import { Logo } from "@/components/logo";
import { SearchShortcut } from "@/components/search-shortcut";
import { ThemeToggle } from "@/components/theme-toggle";
import { TimeZoneCookie } from "@/components/time-zone-cookie";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { requireUser } from "@/lib/auth";

import { IndexStatus } from "./index-status";
import { NavLinks } from "./nav-links";
import { UserMenu } from "./user-menu";

async function CurrentUserMenu() {
  const user = await requireUser();
  return <UserMenu email={user.email} />;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link href="/today" className="rounded-md">
            <Logo />
          </Link>
          <nav
            aria-label="Main"
            className="hidden flex-1 items-center gap-1.5 text-sm md:flex"
          >
            <Suspense fallback={<NavLinks />}>
              <NavLinks highlightActive />
            </Suspense>
          </nav>
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <ThemeToggle />
            <Suspense fallback={<Skeleton className="size-8 rounded-lg" />}>
              <CurrentUserMenu />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-28 sm:px-6 sm:pt-10 md:pb-10">
        {children}
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <Suspense fallback={<NavLinks variant="tabs" />}>
          <NavLinks variant="tabs" highlightActive />
        </Suspense>
      </nav>
      <IndexStatus />
      <TimeZoneCookie />
      <SearchShortcut />
      <Toaster position="bottom-right" mobileOffset={{ bottom: 80 }} />
    </div>
  );
}
