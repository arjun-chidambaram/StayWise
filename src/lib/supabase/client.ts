import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicCredentials, isSupabaseConfigured } from "./config";

export function createSupabaseBrowserClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  const { url, anonKey } = getSupabasePublicCredentials();
  return createBrowserClient(url, anonKey);
}
