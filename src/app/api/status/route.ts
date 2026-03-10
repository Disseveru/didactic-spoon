import { NextResponse } from "next/server";
import { getBotStatus } from "@/lib/bot";
import { getBotStats } from "@/lib/db";

export async function GET() {
  try {
    const [status, stats] = await Promise.all([
      getBotStatus(),
      Promise.resolve(getBotStats()),
    ]);
    
    return NextResponse.json({ status, stats });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
