import { SignIn } from "@clerk/nextjs";

/**
 * Sign-In Page
 *
 * This page renders Clerk's pre-built SignIn component for user authentication.
 * The [[...sign-in]] catch-all route handles all Clerk authentication flows:
 * - Email/password sign-in
 * - Social sign-in (if configured)
 * - Password reset
 * - Email verification
 *
 * After successful authentication, users are redirected to the dashboard home page.
 */
export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <SignIn
        appearance={{
          elements: {
            rootBox: "mx-auto",
            card: "shadow-xl",
          },
        }}
        routing="path"
        path="/sign-in"
        signUpUrl="/sign-up"
        forceRedirectUrl="/"
      />
    </div>
  );
}
