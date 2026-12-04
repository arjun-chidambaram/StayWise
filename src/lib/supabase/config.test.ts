import { describe, expect, it } from "vitest";
import { buildAuthCallbackUrl, normalizeSupabaseUrl } from "./config";

describe("Supabase URL normalization & callback construction", () => {
  it("strips /rest/v1, /auth/v1, and trailing slashes from Supabase URL", () => {
    expect(
      normalizeSupabaseUrl("https://pdoynbcybtcfwnulcrfd.supabase.co/rest/v1/")
    ).toBe("https://pdoynbcybtcfwnulcrfd.supabase.co");

    expect(
      normalizeSupabaseUrl("https://pdoynbcybtcfwnulcrfd.supabase.co/auth/v1")
    ).toBe("https://pdoynbcybtcfwnulcrfd.supabase.co");

    expect(
      normalizeSupabaseUrl("  https://pdoynbcybtcfwnulcrfd.supabase.co/  ")
    ).toBe("https://pdoynbcybtcfwnulcrfd.supabase.co");

    expect(normalizeSupabaseUrl("ftp://invalid.supabase.co")).toBe("");
    expect(normalizeSupabaseUrl("not-a-url")).toBe("");
  });

  it("constructs valid absolute /auth/callback URLs for production and local origins", () => {
    expect(buildAuthCallbackUrl("https://staywise-six.vercel.app")).toBe(
      "https://staywise-six.vercel.app/auth/callback"
    );
    expect(buildAuthCallbackUrl("http://localhost:3000/")).toBe(
      "http://localhost:3000/auth/callback"
    );
  });
});
