import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

let client: ReturnType<typeof createBrowserClient<Database>> | undefined;

/**
 * Supabase client for Client Components, acting as the signed-in user.
 * Row-level security limits it to the user's own rows and files.
 */
export function createClient() {
  client ??= createBrowserClient<Database>(
    supabaseUrl(),
    supabasePublishableKey(),
  );
  return client;
}
