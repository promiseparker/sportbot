import { NextResponse } from "next/server";
import { fetchAvailableSportKeys } from "@/lib/odds-api";

export async function GET() {
  try {
    const keys = await fetchAvailableSportKeys();
    return NextResponse.json(keys);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const status = message.includes("not configured") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
