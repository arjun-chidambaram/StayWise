export function normalizeSupabaseUrl(rawUrl?: string | null): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    // Supabase URL must be the project root origin (e.g. https://<ref>.supabase.co),
    // never /rest/v1 or /auth/v1 which breaks GoTrue and PostgREST paths.
    return parsed.origin;
  } catch {
    return "";
  }
}

export function buildAuthCallbackUrl(originOverride?: string | null): string {
  const candidate =
    originOverride?.trim() ||
    (typeof window !== "undefined" ? window.location.origin : "") ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return `${parsed.origin}/auth/callback`;
    }
  } catch {
    // Fall back below when candidate is not a valid absolute URL
  }
  return "http://localhost:3000/auth/callback";
}

export function isSupabaseConfigured(): boolean {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )?.trim();
  return Boolean(url && key);
}

export function getSupabasePublicCredentials() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey =
    (
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    )?.trim() || "";
  return { url, anonKey };
}

export function getEnvDiagnostics() {
  return {
    supabaseConfigured: isSupabaseConfigured(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    appUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  };
}
