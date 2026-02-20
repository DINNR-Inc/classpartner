import { NextResponse } from "next/server";

/**
 * Health check endpoint for server readiness
 * Used by Electron startup and development workflow
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
}
