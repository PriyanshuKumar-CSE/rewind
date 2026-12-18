import Link from "next/link";
import { Suspense } from "react";

import { Logo } from "@/components/logo";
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
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-6 px-4 sm:px-6">
          <Link href="/subjects" className="rounded-md">
            <Logo />
          </Link>
          <nav
            aria-label="Main"
            className="flex flex-1 items-center gap-1 text-sm"
          >
            <Suspense fallback={<NavLinks />}>
              <NavLinks highlightActive />
            </Suspense>
          </nav>
          <Suspense fallback={<Skeleton className="size-8 rounded-lg" />}>
            <CurrentUserMenu />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
      <IndexStatus />
      <Toaster position="bottom-right" />
    </div>
  );
}
