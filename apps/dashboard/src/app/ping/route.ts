import { NextResponse } from "next/server";

/**
 * Minimal health check endpoint - bypasses all middleware
 * Used to verify Next.js server is running in standalone mode
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    time: new Date().toISOString(),
    message: "Server is running (no middleware)",
  });
}
