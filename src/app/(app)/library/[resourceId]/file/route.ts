import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { getSignedFileUrl } from "@/lib/data/resources";
import { idSchema } from "@/lib/validation/academic";

/**
 * Opens the original file: checks ownership, then redirects to a signed
 * storage URL that expires in a minute. The storage path is never exposed
 * in the page itself.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/library/[resourceId]/file">,
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const id = idSchema.safeParse((await params).resourceId);
  if (!id.success) return new NextResponse("Not found", { status: 404 });

  const url = await getSignedFileUrl(id.data);
  if (!url) return new NextResponse("Not found", { status: 404 });

  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
