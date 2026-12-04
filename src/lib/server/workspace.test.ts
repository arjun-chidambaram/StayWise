import { beforeEach, describe, expect, it, vi } from "vitest";

type FilterCall = { table: string; column: string; value: unknown };

function createMockSupabase(userId: string, bizId: string, fullName: string, email: string) {
  const filters: FilterCall[] = [];

  const makeChain = (table: string) => {
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: (column: string, value: unknown) => {
        filters.push({ table, column, value });
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => {
        if (table === "profiles") {
          return {
            data: { id: userId, full_name: fullName, email, created_at: "", updated_at: "" },
            error: null,
          };
        }
        return { data: null, error: null };
      },
      then: (resolve: (val: unknown) => void) => {
        if (table === "businesses") {
          resolve({
            data: [
              {
                id: bizId,
                owner_id: userId,
                name: `${fullName} Workspace`,
                industry: "Retail",
                description: null,
                default_weights: { price: 25, delivery: 25, availability: 20, service: 15, quality: 15 },
                demo_seeded: false,
                created_at: "",
                updated_at: "",
              },
            ],
            error: null,
          });
          return;
        }
        resolve({ data: [], error: null });
      },
    };
    return chain;
  };

  return {
    filters,
    client: {
      auth: {
        getUser: async () => ({
          data: { user: { id: userId, email, user_metadata: { full_name: fullName } } },
          error: null,
        }),
      },
      from: (table: string) => makeChain(table),
    },
  };
}

let activeMock: ReturnType<typeof createMockSupabase>;

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => activeMock.client,
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => true,
  getEnvDiagnostics: () => ({
    supabaseConfigured: true,
    geminiConfigured: false,
    appUrl: "http://localhost:3000",
  }),
}));

import { loadFullWorkspaceDataset } from "./workspace";

describe("Workspace query scoping & isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scopes every table query exclusively to the authenticated user's own business_id", async () => {
    activeMock = createMockSupabase("user-alpha", "biz-alpha", "Alpha", "alpha@example.com");
    const alphaRes = await loadFullWorkspaceDataset();
    expect(alphaRes.dataset?.business.id).toBe("biz-alpha");

    const alphaBizFilter = activeMock.filters.find((f) => f.table === "businesses");
    expect(alphaBizFilter).toEqual({ table: "businesses", column: "owner_id", value: "user-alpha" });

    for (const table of [
      "customers",
      "brands",
      "analyses",
      "analysis_results",
      "recommendations",
      "scenarios",
      "reports",
      "activity_logs",
    ]) {
      expect(activeMock.filters).toContainEqual({
        table,
        column: "business_id",
        value: "biz-alpha",
      });
      expect(activeMock.filters).not.toContainEqual({
        table,
        column: "business_id",
        value: "biz-beta",
      });
    }

    activeMock = createMockSupabase("user-beta", "biz-beta", "Beta", "beta@example.com");
    const betaRes = await loadFullWorkspaceDataset();
    expect(betaRes.dataset?.business.id).toBe("biz-beta");
    expect(activeMock.filters).toContainEqual({
      table: "customers",
      column: "business_id",
      value: "biz-beta",
    });
    expect(activeMock.filters).not.toContainEqual({
      table: "customers",
      column: "business_id",
      value: "biz-alpha",
    });
  });
});
