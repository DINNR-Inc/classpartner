import { SignUp } from "@clerk/nextjs";

/**
 * Sign-Up Page
 *
 * This page renders Clerk's pre-built SignUp component for user registration.
 * The [[...sign-up]] catch-all route handles all Clerk registration flows:
 * - Email/password registration
 * - Social sign-up (if configured)
 * - Email verification
 * - User profile creation
 *
 * After successful registration, users are redirected to the dashboard home page.
 */
export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <SignUp
        appearance={{
          elements: {
            rootBox: "mx-auto",
            card: "shadow-xl",
          },
        }}
        routing="path"
        path="/sign-up"
        signInUrl="/sign-in"
        forceRedirectUrl="/"
      />
    </div>
  );
}
