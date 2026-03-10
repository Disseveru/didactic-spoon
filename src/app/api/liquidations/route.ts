import { NextResponse } from "next/server";
import { getLiquidations } from "@/lib/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get("limit") || "50");
  const offset = parseInt(searchParams.get("offset") || "0");

  try {
    const liquidations = getLiquidations(Math.min(limit, 200), offset);
    return NextResponse.json({ liquidations, total: liquidations.length });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
