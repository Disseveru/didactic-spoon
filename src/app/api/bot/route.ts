import { NextResponse } from "next/server";
import { startBot, stopBot, getBotStatus } from "@/lib/bot";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { action: string };
    const { action } = body;

    if (action === "start") {
      startBot().catch(console.error); // Non-blocking
      return NextResponse.json({ success: true, message: "Bot starting..." });
    } else if (action === "stop") {
      await stopBot();
      return NextResponse.json({ success: true, message: "Bot stopped" });
    } else {
      return NextResponse.json({ error: "Invalid action. Use 'start' or 'stop'" }, { status: 400 });
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET() {
  try {
    const status = await getBotStatus();
    return NextResponse.json(status);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
