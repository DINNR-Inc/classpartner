# Authentication System Documentation

## Overview

ClassPartner uses [Clerk](https://clerk.com) for authentication and user management. This document provides a comprehensive guide to the authentication architecture, user flows, and implementation details.

## Table of Contents

- [Architecture](#architecture)
- [User Flow](#user-flow)
- [Implementation Details](#implementation-details)
- [File Structure](#file-structure)
- [Configuration](#configuration)
- [Development](#development)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)
- [Security Considerations](#security-considerations)
- [API Reference](#api-reference)

---

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Electron Desktop App                     │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │            Next.js Application (Port 3001)             │ │
│  │                                                        │ │
│  │  ┌──────────────────────────────────────────────────┐ │ │
│  │  │         Clerk Middleware (middleware.ts)         │ │ │
│  │  │  • Intercepts all requests                       │ │ │
│  │  │  • Checks authentication status                  │ │ │
│  │  │  • Redirects unauthenticated users to /sign-in   │ │ │
│  │  └──────────────────────────────────────────────────┘ │ │
│  │                                                        │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌─────────────┐ │ │
│  │  │   /sign-in   │  │   /sign-up   │  │  Dashboard  │ │ │
│  │  │   (Public)   │  │   (Public)   │  │ (Protected) │ │ │
│  │  └──────────────┘  └──────────────┘  └─────────────┘ │ │
│  │                                                        │ │
│  │  ┌──────────────────────────────────────────────────┐ │ │
│  │  │           ClerkProvider (Root Layout)            │ │ │
│  │  │  • Manages auth state across the app            │ │ │
│  │  │  • Provides hooks: useUser(), useAuth(), etc.   │ │ │
│  │  └──────────────────────────────────────────────────┘ │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                   ┌─────────────────────┐
                   │    Clerk Backend    │
                   │  • User Management  │
                   │  • Session Tokens   │
                   │  • Authentication   │
                   └─────────────────────┘
```

### Component Hierarchy

```
ClerkProvider (app/layout.tsx)
└── ThemeProvider
    └── SettingsProvider
        └── ClassesProvider
            └── DashboardDataProvider
                └── TranscriptionStreamProvider
                    ├── SignIn Page (public)
                    ├── SignUp Page (public)
                    └── Dashboard Layout (protected)
                        ├── AppSidebar
                        │   └── NavUser (displays user profile)
                        └── Dashboard Pages
```

---

## User Flow

### 1. Initial App Launch (Unauthenticated User)

```
1. User opens desktop app
   └─> Electron launches and loads http://localhost:3001

2. Next.js server starts
   └─> Middleware checks authentication status
       └─> User not authenticated
           └─> Redirect to /sign-in

3. Sign-in page renders
   └─> Clerk's <SignIn /> component displays
       └─> User sees authentication form IN the desktop app
           (no external browser required)

4. User enters credentials and submits
   └─> Clerk handles authentication
       └─> Creates session token
           └─> Stores in secure HTTP-only cookies

5. Authentication successful
   └─> Clerk redirects to / (dashboard home)
       └─> Middleware allows access (session valid)
           └─> Dashboard loads with user profile in sidebar
```

### 2. Returning User (Already Authenticated)

```
1. User opens desktop app
   └─> Electron launches and loads http://localhost:3001

2. Next.js server starts
   └─> Middleware checks authentication status
       └─> Valid session found in cookies
           └─> Allow access to dashboard

3. Dashboard loads immediately
   └─> User profile appears in sidebar
   └─> No sign-in required
```

### 3. Sign-Up Flow

```
1. User clicks "Sign up" on sign-in page
   └─> Navigate to /sign-up

2. Sign-up page renders
   └─> Clerk's <SignUp /> component displays
       └─> User fills registration form
           ├─> Email
           ├─> Password
           └─> (Optional) Profile information

3. User submits form
   └─> Clerk creates account
       └─> Sends verification email (if configured)
           └─> User verifies email
               └─> Automatic sign-in
                   └─> Redirect to dashboard
```

### 4. Profile Management Flow

```
1. User clicks on avatar in sidebar
   └─> Dropdown menu appears

2. User clicks "Account"
   └─> Navigate to /profile

3. Profile page renders
   └─> Clerk's <UserProfile /> component displays
       └─> Tabs available:
           ├─> Profile (edit name, email, avatar)
           ├─> Security (password, 2FA)
           ├─> Connected Accounts (social logins)
           └─> Sessions (active devices)

4. User makes changes
   └─> Email verification required for email changes
       └─> Changes saved automatically
           └─> User profile updates across app
```

### 5. Sign-Out Flow

```
1. User clicks "Log out" in NavUser dropdown
   └─> "Signing out..." indicator appears
       └─> All menu items disabled during sign-out

2. handleSignOut() executes
   └─> Calls signOut({ redirectUrl: "/sign-in" })
       └─> Clerk clears session cookies
           └─> Direct redirect to /sign-in (no error flash)

3. Sign-in page displays
   └─> User can sign in again or close app
```

**Improvements in Sign-Out Flow:**
- ✅ Proper loading state ("Signing out...")
- ✅ Menu items disabled during sign-out
- ✅ Direct redirect to /sign-in (prevents error flash)
- ✅ Error handling if sign-out fails
- ✅ Smooth, seamless experience

---

## Implementation Details

### Middleware Protection

**File:** `apps/dashboard/src/middleware.ts`

The middleware runs on EVERY request and enforces authentication:

```typescript
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",      // Sign-in page and sub-routes
  "/sign-up(.*)",      // Sign-up page and sub-routes
  "/api/health(.*)",   // Health check for Electron startup
]);

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect(); // Redirect to /sign-in if not authenticated
  }
});
```

**Route Protection Rules:**
- ✅ **Public:** `/sign-in`, `/sign-up`, `/api/health`
- 🔒 **Protected:** Everything else (dashboard, API routes, etc.)

### Sign-In Page

**File:** `apps/dashboard/src/app/sign-in/[[...sign-in]]/page.tsx`

Uses Clerk's pre-built `<SignIn />` component:

```typescript
import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <SignIn
        routing="path"
        path="/sign-in"
        signUpUrl="/sign-up"
        forceRedirectUrl="/"
      />
    </div>
  );
}
```

**Features:**
- Email/password authentication
- Social sign-in (if configured in Clerk Dashboard)
- Password reset flow
- Email verification
- Responsive design with Tailwind CSS
- Automatic redirect to dashboard after sign-in

### Sign-Up Page

**File:** `apps/dashboard/src/app/sign-up/[[...sign-up]]/page.tsx`

Similar to sign-in, uses Clerk's `<SignUp />` component:

```typescript
import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <SignUp
        routing="path"
        path="/sign-up"
        signInUrl="/sign-in"
        forceRedirectUrl="/"
      />
    </div>
  );
}
```

**Features:**
- User registration form
- Email verification
- Profile creation
- Automatic sign-in after registration
- Link to sign-in page

### User Profile Display

**File:** `apps/dashboard/src/components/sidebar/nav-user.tsx`

Displays authenticated user information in the sidebar:

```typescript
import { useUser, useClerk } from "@clerk/nextjs";

export function NavUser() {
  const { user } = useUser();
  const { signOut } = useClerk();

  const userDisplayName = user.fullName || user.username || "User";
  const userEmail = user.primaryEmailAddress?.emailAddress || "";
  const userAvatar = user.imageUrl;

  return (
    // ... UI with user info and sign-out button
  );
}
```

**Displayed Information:**
- User's full name or username
- Primary email address
- Profile picture (avatar)
- Navigation to profile page
- Sign-out button with loading state

**Key Features:**
- ✅ Navigate to profile page via "Account" menu item
- ✅ Graceful sign-out with loading indicator
- ✅ Error handling for sign-out failures
- ✅ All menu items disabled during sign-out
- ✅ Direct redirect to `/sign-in` (no error flash)

### User Profile Page

**File:** `apps/dashboard/src/app/(dashboard)/profile/[[...profile]]/page.tsx`

Uses Clerk's pre-built `<UserProfile />` component for complete profile management.

**Important:** The route uses the catch-all pattern `[[...profile]]` which is required by Clerk
to handle internal routing for different profile sections (profile, security, connected accounts, sessions).

**Theme Integration:**
The component is fully themed to match the app's design system using Clerk's `appearance` API:

```typescript
import { UserProfile } from "@clerk/nextjs";

export default function ProfilePage() {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-start justify-center p-4">
      <UserProfile
        appearance={{
          variables: {
            colorBackground: "hsl(var(--background))",
            colorPrimary: "hsl(var(--primary))",
            borderRadius: "var(--radius)",
            // ... maps to all CSS variables
          },
          elements: {
            card: "bg-card border-border",
            formFieldInput: "bg-card text-foreground",
            // ... styles all Clerk elements with Tailwind classes
          },
        }}
        routing="path"
        path="/profile"
      />
    </div>
  );
}
```

**Theme Features:**
- ✅ Automatic light/dark mode support (via ThemeProvider)
- ✅ Matches app's color scheme (background, primary, accent, etc.)
- ✅ Consistent typography and spacing
- ✅ Seamless integration with dashboard UI
- ✅ Custom scrollbar styling
- ✅ Proper form element theming

**Features Provided:**
- ✅ **Profile Tab:**
  - Edit full name
  - Change email address (with verification)
  - Upload and crop profile picture
  - Update username

- ✅ **Security Tab:**
  - Change password (with strength validation)
  - Enable two-factor authentication (2FA)
  - View backup codes
  - Security recommendations

- ✅ **Connected Accounts Tab:**
  - Link/unlink social accounts (Google, GitHub, etc.)
  - Manage OAuth connections
  - Primary account designation

- ✅ **Sessions Tab:**
  - View all active sessions
  - See device and location information
  - Revoke sessions remotely
  - "Sign out from all devices" option

**User Experience:**
- All changes require email verification
- Real-time validation and feedback
- Responsive design matches app theme
- Professional, polished interface
- Comprehensive error handling

### Dashboard Layout Protection

**File:** `apps/dashboard/src/app/(dashboard)/layout.tsx`

Provides loading state and client-side auth check:

```typescript
import { useUser } from "@clerk/nextjs";

export default function DashboardLayout({ children }) {
  const { isLoaded, isSignedIn } = useUser();

  if (!isLoaded) {
    return <LoadingSpinner />;
  }

  if (!isSignedIn) {
    return null; // Middleware will redirect
  }

  return <DashboardUI>{children}</DashboardUI>;
}
```

**Benefits:**
- Shows loading spinner during Clerk initialization
- Prevents flash of unauthenticated content
- Double layer of protection (middleware + client)

---

## File Structure

```
apps/dashboard/
├── src/
│   ├── app/
│   │   ├── layout.tsx                         # Root layout with ClerkProvider
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx                     # Protected dashboard layout
│   │   │   ├── page.tsx                       # Dashboard home page
│   │   │   └── profile/
│   │   │       └── [[...profile]]/
│   │   │           └── page.tsx               # User profile page (catch-all route)
│   │   ├── sign-in/
│   │   │   └── [[...sign-in]]/
│   │   │       └── page.tsx                   # Sign-in page
│   │   ├── sign-up/
│   │   │   └── [[...sign-up]]/
│   │   │       └── page.tsx                   # Sign-up page
│   │   └── api/
│   │       └── health/
│   │           └── route.ts                   # Health check endpoint
│   ├── middleware.ts                          # Clerk middleware (route protection)
│   └── components/
│       └── sidebar/
│           ├── nav-user.tsx                   # User profile component with navigation
│           └── app-sidebar.tsx                # Main sidebar
├── .env.local                                 # Environment variables (API keys)
└── next.config.ts                             # Next.js configuration

docs/
└── AUTHENTICATION.md                          # This documentation

package.json                                   # Contains desktop:dev script
```

---

## Configuration

### Environment Variables

**File:** `apps/dashboard/.env.local`

```bash
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

**How to Get Keys:**
1. Go to [Clerk Dashboard](https://dashboard.clerk.com)
2. Select your application
3. Navigate to **API Keys** in the sidebar
4. Copy **Publishable Key** and **Secret Key**

**Security Notes:**
- ✅ `.env.local` is in `.gitignore` (never commit real keys)
- ✅ `NEXT_PUBLIC_*` keys are safe to expose to client
- ⚠️ `CLERK_SECRET_KEY` must NEVER be exposed to client code

### Clerk Dashboard Configuration

**URL Configuration:**

1. Go to **Clerk Dashboard** → **Paths**
2. Set the following URLs:

   | Setting | Development | Production |
   |---------|-------------|------------|
   | **Home URL** | `http://localhost:3001` | Your production URL |
   | **Sign-in URL** | Leave as "Account Portal" | Same |
   | **Sign-up URL** | Leave as "Account Portal" | Same |
   | **After sign-in** | `/` | `/` |
   | **After sign-up** | `/` | `/` |

**Authentication Methods:**

1. Go to **User & Authentication** → **Email, Phone, Username**
2. Enable desired methods:
   - ✅ Email address (recommended)
   - ☐ Phone number (optional)
   - ☐ Username (optional)

3. Go to **User & Authentication** → **Social Connections**
4. Enable social providers if desired:
   - Google
   - GitHub
   - Microsoft
   - etc.

---

## Development

### Starting the App

```bash
# Start all services (dashboard, overlay, electron)
npm run desktop:dev
```

**What happens:**
1. Next.js dev server starts on port 3001
2. Vite dev server (overlay) starts on port 5174
3. `wait-on` polls `http://localhost:3001/api/health`
4. Once health check passes, Electron launches
5. App loads dashboard (redirects to sign-in if not authenticated)

### Health Check Endpoint

**File:** `apps/dashboard/src/app/api/health/route.ts`

Purpose: Allow `wait-on` to detect when the Next.js server is ready.

```typescript
export async function GET() {
  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "classpartner-dashboard",
  }, { status: 200 });
}

export async function HEAD() {
  return new NextResponse(null, { status: 200 });
}
```

**Why it's needed:**
- `wait-on` makes HEAD/GET requests to check server readiness
- Without `/api/health`, it would check `/` which requires authentication
- Protected routes return 401/302, so `wait-on` never considers server "ready"
- `/api/health` is public and returns 200 immediately

### Testing Authentication

1. **Sign Up:**
   ```bash
   npm run desktop:dev
   # App opens, shows sign-in page
   # Click "Sign up"
   # Fill registration form
   # Submit
   # Check email for verification (if enabled)
   # Dashboard loads after verification
   ```

2. **Sign In:**
   ```bash
   # Close and reopen app
   # Should show sign-in page if session expired
   # Enter credentials
   # Dashboard loads
   ```

3. **Profile Management:**
   ```bash
   # Click user avatar in sidebar
   # Click "Account" in dropdown
   # Profile page loads with UserProfile component
   # Try editing:
   #   - Name
   #   - Email (requires verification)
   #   - Profile picture (upload and crop)
   #   - Password
   # Changes reflect immediately in sidebar
   ```

4. **Sign Out:**
   ```bash
   # Click user avatar in sidebar
   # Click "Log out"
   # See "Signing out..." indicator
   # Smoothly redirected to sign-in page (no error flash)
   ```

5. **Session Persistence:**
   ```bash
   # Sign in
   # Close app
   # Reopen app
   # Should load dashboard directly (no sign-in required)
   ```

---

## Production Deployment

### Building for Production

```bash
# Build the Next.js app
npm run build:web

# Package Electron app
npm run desktop:make
```

### Production Considerations

1. **Environment Variables:**
   - Use production Clerk keys
   - Set production URLs in Clerk Dashboard

2. **Session Management:**
   - Clerk handles token refresh automatically
   - Sessions persist across app restarts
   - Configurable session lifetime in Clerk Dashboard

3. **Offline Handling:**
   - Implement offline detection
   - Show appropriate UI when authentication cannot be verified
   - Cache user data for offline access (if needed)

4. **Updates:**
   - Ensure authentication state is preserved during app updates
   - Test sign-in flow after auto-update

---

## Troubleshooting

### Problem: Infinite redirect loop

**Symptoms:** App keeps redirecting between `/` and `/sign-in`

**Solution:**
- Check middleware configuration in `middleware.ts`
- Ensure `/sign-in` is in the public routes list
- Verify Clerk environment variables are set correctly

### Problem: 404 on all routes during startup

**Symptoms:** `wait-on` logs show `HEAD / 404 in XXXms` repeatedly

**Solution:**
- This was the original issue that led to creating `/api/health`
- Verify `package.json` uses `http://localhost:3001/api/health`
- Ensure `/api/health` is in public routes in `middleware.ts`

### Problem: "Clerk: Missing publishableKey" error

**Symptoms:** App crashes with missing key error

**Solution:**
- Check `.env.local` file exists in `apps/dashboard/`
- Verify `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set
- Restart dev server after adding environment variables

### Problem: User profile not showing in sidebar

**Symptoms:** Sidebar shows empty or generic user info

**Solution:**
- Check `NavUser` component is using `useUser()` hook
- Verify `ClerkProvider` wraps the app in `layout.tsx`
- Check browser console for Clerk errors
- Ensure user is actually signed in (check `isSignedIn` state)

### Problem: Sign-in works but dashboard shows blank

**Symptoms:** After signing in, dashboard is empty or crashes

**Solution:**
- Check dashboard layout's auth check logic
- Verify `useUser()` is returning user data
- Check for JavaScript errors in dev console
- Ensure all dashboard components handle loading states

### Problem: Session expires too quickly

**Symptoms:** User has to sign in frequently

**Solution:**
- Go to Clerk Dashboard → **Sessions**
- Adjust session lifetime settings
- Enable "Extend session on activity"
- Consider implementing remember me functionality

---

## Security Considerations

### Best Practices

1. **Environment Variables:**
   - ✅ Never commit `.env.local` to version control
   - ✅ Use different keys for development and production
   - ✅ Rotate secret keys periodically
   - ✅ Limit access to production keys

2. **Route Protection:**
   - ✅ Use middleware for server-side protection (primary defense)
   - ✅ Add client-side checks for better UX (secondary defense)
   - ✅ Assume all client-side data can be manipulated
   - ✅ Validate permissions on API routes

3. **Session Management:**
   - ✅ Use HTTP-only cookies (Clerk default)
   - ✅ Enable CSRF protection (Clerk default)
   - ✅ Set appropriate session lifetime
   - ✅ Implement logout on all devices if needed

4. **User Data:**
   - ✅ Only request necessary user information
   - ✅ Use Clerk's built-in profile fields when possible
   - ✅ Implement proper data access controls
   - ✅ Follow GDPR/privacy regulations

### Security Checklist

- [ ] `.env.local` is in `.gitignore`
- [ ] Production keys are different from development keys
- [ ] Middleware protects all sensitive routes
- [ ] API endpoints validate authentication
- [ ] Session lifetime is appropriate for use case
- [ ] User data is only accessible to authorized users
- [ ] Audit logs are enabled in Clerk Dashboard (if needed)
- [ ] Rate limiting is configured (if needed)

---

## API Reference

### Clerk Hooks

#### `useUser()`

Returns the current user object and loading state.

```typescript
import { useUser } from "@clerk/nextjs";

function MyComponent() {
  const { isLoaded, isSignedIn, user } = useUser();

  if (!isLoaded) return <div>Loading...</div>;
  if (!isSignedIn) return <div>Not signed in</div>;

  return <div>Hello, {user.fullName}!</div>;
}
```

**Properties:**
- `isLoaded`: boolean - Clerk has finished loading
- `isSignedIn`: boolean - User is authenticated
- `user`: User | null - Current user object

**User Object Properties:**
- `id`: string - Unique user ID
- `fullName`: string - User's full name
- `firstName`: string - First name
- `lastName`: string - Last name
- `username`: string - Username (if enabled)
- `primaryEmailAddress`: EmailAddress - Primary email
- `imageUrl`: string - Profile picture URL
- `createdAt`: Date - Account creation date

#### `useClerk()`

Returns Clerk methods for managing authentication.

```typescript
import { useClerk } from "@clerk/nextjs";

function SignOutButton() {
  const { signOut } = useClerk();

  return (
    <button onClick={() => signOut({ redirectUrl: "/sign-in" })}>
      Sign Out
    </button>
  );
}
```

**Methods:**
- `signOut(options?)`: Sign out the user
- `openSignIn()`: Open sign-in modal (if using modal mode)
- `openSignUp()`: Open sign-up modal (if using modal mode)
- `redirectToSignIn()`: Programmatically redirect to sign-in
- `redirectToSignUp()`: Programmatically redirect to sign-up

#### `useAuth()`

Returns authentication state and session methods.

```typescript
import { useAuth } from "@clerk/nextjs";

function MyComponent() {
  const { isLoaded, userId, sessionId, getToken } = useAuth();

  async function callAPI() {
    const token = await getToken();
    // Use token for API calls
  }

  return <div>User ID: {userId}</div>;
}
```

**Properties:**
- `isLoaded`: boolean - Auth state is loaded
- `userId`: string | null - Current user ID
- `sessionId`: string | null - Current session ID
- `isSignedIn`: boolean - User is authenticated
- `getToken()`: Promise<string | null> - Get session token for API calls

### Clerk Components

#### `<SignIn />`

Pre-built sign-in component.

```typescript
<SignIn
  routing="path"              // Use Next.js routing
  path="/sign-in"             // URL path
  signUpUrl="/sign-up"        // Link to sign-up page
  forceRedirectUrl="/"        // Redirect after sign-in
  appearance={{               // Customize appearance
    elements: {
      card: "shadow-xl",
    },
  }}
/>
```

#### `<SignUp />`

Pre-built sign-up component.

```typescript
<SignUp
  routing="path"
  path="/sign-up"
  signInUrl="/sign-in"
  forceRedirectUrl="/"
  appearance={{
    elements: {
      card: "shadow-xl",
    },
  }}
/>
```

#### `<UserButton />`

Pre-built user profile button with dropdown.

```typescript
import { UserButton } from "@clerk/nextjs";

function Header() {
  return (
    <header>
      <UserButton afterSignOutUrl="/sign-in" />
    </header>
  );
}
```

**Note:** ClassPartner uses a custom `NavUser` component instead of `<UserButton />` for more design control.

---

## Additional Resources

### Official Documentation
- [Clerk Documentation](https://clerk.com/docs)
- [Clerk Next.js Guide](https://clerk.com/docs/nextjs)
- [Clerk Electron Guide](https://clerk.com/docs/references/electron)

### Useful Links
- [Clerk Dashboard](https://dashboard.clerk.com)
- [Clerk Status Page](https://status.clerk.com)
- [Clerk Community](https://clerk.com/discord)

### Support
- **Clerk Support:** support@clerk.com
- **Documentation Issues:** Open issue on ClassPartner repository

---

## Changelog

### v0.3.4 (2026-01-11)
- 🧹 **Improved:** Simplified user dropdown menu
  - Removed "Upgrade to Pro" menu item (not needed for current version)
  - Removed "Billing" menu item (not implemented)
  - Removed "Notifications" menu item (not implemented)
  - Cleaned up unused icon imports (Sparkles, CreditCard, Bell)
  - Menu now focuses on essential actions: Account and Log out

### v0.3.3 (2026-01-11)
- 🎨 **Fixed:** Text visibility for "Primary" badge and provider names
  - Primary badge now has solid primary background with white text (high contrast)
  - Connected account provider names (Google, Microsoft, etc.) are white/foreground color
  - Added multiple Clerk element targets for provider text styling
  - Custom CSS ensures text visibility with !important overrides
  - Improved font weight for better readability

### v0.3.2 (2026-01-11)
- 🐛 **Fixed:** Delete account button red styling with aggressive targeting
  - Added custom global CSS to force red styling on delete button
  - Multiple CSS selectors to ensure compatibility with Clerk's DOM
  - Targets data attributes, class names, and test IDs
  - !important flags to override Clerk's default styles
  - Converted to client component for style injection

### v0.3.1 (2026-01-11)
- 🎨 **Improved:** Profile page button visibility and styling
  - Upload button now has prominent primary color with better contrast
  - "Primary" email badge is more visible with accent background
  - Delete account button styled in red with shadow for prominence
  - Remove avatar button has destructive styling
  - All buttons now have proper hover states and visibility

### v0.3.0 (2026-01-11)
- 🐛 **Fixed:** Clerk configuration error for UserProfile component
  - Converted `/profile/page.tsx` to `/profile/[[...profile]]/page.tsx`
  - Catch-all route pattern now properly supports Clerk's internal routing
  - Resolves "component is not configured correctly" error
- ✨ **Enhanced:** Profile page theme integration
  - Comprehensive appearance customization using Clerk's API
  - Fully integrated with app's light/dark theme
  - Maps all CSS variables (background, primary, border, etc.)
  - Styles all Clerk elements with Tailwind classes
  - Seamless visual integration with dashboard
- 🐛 **Fixed:** Duplicate "Delete account" label styling issue
  - Hidden duplicate heading using CSS selectors
  - Proper spacing and layout for danger zone
- 📚 **Updated:** Documentation with catch-all route explanation
  - Clarified route pattern requirements
  - Documented theme customization approach
  - Updated file structure

### v0.2.0 (2026-01-11)
- ✨ **New:** User profile page with full profile management
  - Edit name, email, and profile picture
  - Change password with strength validation
  - Two-factor authentication setup
  - Manage connected accounts (social logins)
  - View and manage active sessions
  - Device management and remote sign-out
- 🐛 **Fixed:** Sign-out error flash and navigation issues
  - Proper loading state during sign-out ("Signing out...")
  - Direct redirect to `/sign-in` (eliminates error flash)
  - All menu items disabled during sign-out
  - Error handling for failed sign-out attempts
- ✨ **New:** Profile navigation from sidebar
  - "Account" menu item navigates to `/profile`
  - Seamless integration with existing UI
- 📚 **Updated:** Documentation with profile management flows
  - Detailed profile page features
  - Updated user flows and testing guide
  - Enhanced troubleshooting section

### v0.1.0 (2026-01-11)
- Initial implementation of Clerk authentication
- Sign-in and sign-up pages with pre-built components
- Middleware-based route protection
- Health check endpoint for Electron startup
- User profile display in sidebar
- Session persistence across app restarts
- Comprehensive documentation

---

**Last Updated:** 2026-01-11
**Maintained By:** ClassPartner Development Team
**Status:** Production Ready
