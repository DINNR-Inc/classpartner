import { NextResponse } from "next/server";

/**
 * Health Check Endpoint
 *
 * This endpoint is used by the Electron app's startup script to determine
 * when the Next.js development server is ready to accept connections.
 *
 * The `wait-on` package polls this endpoint during app startup. Once it
 * receives a 200 OK response, it knows the server is ready and launches
 * the Electron window.
 *
 * This endpoint is intentionally public (not protected by Clerk middleware)
 * to allow unauthenticated health checks.
 *
 * @returns {Response} 200 OK with server status
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      timestamp: new Date().toISOString(),
      service: "classpartner-dashboard",
    },
    { status: 200 }
  );
}

/**
 * HEAD method support for wait-on
 *
 * The wait-on package can use either GET or HEAD requests.
 * This ensures compatibility with both request types.
 */
export async function HEAD() {
  return new NextResponse(null, { status: 200 });
}
