import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

// Calls to action that know whether the visitor is signed in. The page shell
// is static; these stream in, with the signed-out version as the fallback.

/** Hero buttons are larger than the app's: they are the page's main actions. */
const HERO =
  "h-11 rounded-xl px-5 text-[0.95rem] has-data-[icon=inline-end]:pr-4";

type Tone = "default" | "inverse";

/** On the ink-blue band the primary button turns light, and vice versa. */
const TONE: Record<Tone, { primary: string; secondary: string }> = {
  default: { primary: "", secondary: "" },
  inverse: {
    primary: "bg-background text-foreground hover:bg-background/90",
    secondary:
      "border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground dark:bg-transparent",
  },
};

type ActionProps = { className?: string; tone?: Tone };

function HeaderSignedOut() {
  return (
    <>
      <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
        Sign in
      </Link>
      <Link href="/signup" className={buttonVariants()}>
        Start free
      </Link>
    </>
  );
}

async function HeaderForUser() {
  const user = await getCurrentUser();
  if (!user) return <HeaderSignedOut />;
  return (
    <Link href="/subjects" className={buttonVariants()}>
      Open Rewind
      <ArrowRight aria-hidden data-icon="inline-end" />
    </Link>
  );
}

export function HeaderActions() {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Suspense fallback={<HeaderSignedOut />}>
        <HeaderForUser />
      </Suspense>
    </div>
  );
}

function ActionPair({
  primary,
  secondary,
  className,
  tone = "default",
}: ActionProps & {
  primary: { href: string; label: string };
  secondary: { href: string; label: string };
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <Link
        href={primary.href}
        className={cn(buttonVariants({ size: "lg" }), HERO, TONE[tone].primary)}
      >
        {primary.label}
        <ArrowRight aria-hidden data-icon="inline-end" />
      </Link>
      <Link
        href={secondary.href}
        className={cn(
          buttonVariants({ size: "lg", variant: "outline" }),
          HERO,
          TONE[tone].secondary,
        )}
      >
        {secondary.label}
      </Link>
    </div>
  );
}

function SignedOutPair(props: ActionProps) {
  return (
    <ActionPair
      {...props}
      primary={{ href: "/signup", label: "Start free" }}
      secondary={{ href: "/login", label: "I have an account" }}
    />
  );
}

async function PairForUser(props: ActionProps) {
  const user = await getCurrentUser();
  if (!user) return <SignedOutPair {...props} />;
  return (
    <ActionPair
      {...props}
      primary={{ href: "/subjects", label: "Open Rewind" }}
      secondary={{ href: "/search", label: "Search your library" }}
    />
  );
}

export function HeroActions(props: ActionProps) {
  return (
    <Suspense fallback={<SignedOutPair {...props} />}>
      <PairForUser {...props} />
    </Suspense>
  );
}
