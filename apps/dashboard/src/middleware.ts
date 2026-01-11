import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

/**
 * Clerk Middleware Configuration
 *
 * This middleware protects all routes in the application except for:
 * - Authentication pages (/sign-in, /sign-up)
 * - Health check endpoint (/api/health)
 *
 * Protected routes require users to be authenticated via Clerk.
 * Unauthenticated requests to protected routes are redirected to /sign-in.
 *
 * Note: The /profile route is protected and requires authentication.
 * Clerk's UserProfile component handles internal routing for different
 * sections (profile, security, connected accounts, etc.) using the
 * catch-all [[...profile]] route pattern.
 */

// Define public routes that don't require authentication
const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",      // Sign-in page and all sub-routes
  "/sign-up(.*)",      // Sign-up page and all sub-routes
  "/api/health(.*)",   // Health check endpoint for Electron startup
]);

export default clerkMiddleware(async (auth, request) => {
  // Protect all routes except public ones
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
