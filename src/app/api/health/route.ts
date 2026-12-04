import { NextResponse } from "next/server";
import { getEnvDiagnostics } from "@/lib/supabase/config";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "STAYWISE",
    integrations: getEnvDiagnostics(),
  });
}
