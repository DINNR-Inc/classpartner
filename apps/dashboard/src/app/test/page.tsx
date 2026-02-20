import { auth, currentUser } from "@clerk/nextjs/server";
import Link from "next/link";

export default async function TestPage() {
  // Server-side auth check
  let authStatus = "unknown";
  let userId = null;
  let userName = null;

  try {
    const { userId: authUserId } = await auth();
    userId = authUserId;
    authStatus = authUserId ? "authenticated" : "not authenticated";

    if (authUserId) {
      const user = await currentUser();
      userName = user?.firstName || user?.emailAddresses?.[0]?.emailAddress || "User";
    }
  } catch (error) {
    authStatus = `error: ${error instanceof Error ? error.message : String(error)}`;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
      <div className="p-8 bg-gray-800 rounded-lg max-w-md">
        <h1 className="text-2xl font-bold mb-4">Auth Test Page</h1>
        <div className="space-y-2">
          <p><strong>Status:</strong> {authStatus}</p>
          {userId && <p><strong>User ID:</strong> {userId}</p>}
          {userName && <p><strong>Name:</strong> {userName}</p>}
        </div>
        <div className="mt-6 space-y-2">
          <Link href="/" className="block text-blue-400 hover:underline">Go to Dashboard</Link>
          <Link href="/sign-in" className="block text-blue-400 hover:underline">Go to Sign In</Link>
        </div>
      </div>
    </div>
  );
}
