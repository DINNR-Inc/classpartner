"use client";

import { UserProfile } from "@clerk/nextjs";

/**
 * User Profile Page (Catch-all Route)
 *
 * This page renders Clerk's pre-built UserProfile component for managing user account.
 * The [[...profile]] catch-all route pattern is required by Clerk to handle internal routing
 * for different profile sections (profile, security, connected accounts, sessions, etc.).
 *
 * Features provided by Clerk's UserProfile component:
 * - Edit profile information (name, username, email)
 * - Upload and crop profile picture
 * - Change password with strength validation
 * - Manage connected accounts (social logins)
 * - Two-factor authentication setup
 * - Active sessions management
 * - Account deletion
 *
 * Theme Integration:
 * - Fully integrated with app's light/dark theme using CSS variables
 * - Matches dashboard design system (colors, typography, spacing, shadows)
 * - Seamless visual integration with existing UI components
 *
 * This component is protected by middleware - only authenticated users can access it.
 */
export default function ProfilePage() {
  return (
    <>
      {/* Custom CSS for styling overrides */}
      <style jsx global>{`
        /* Target Clerk's delete account button with multiple selectors */
        [data-localization-key*="deleteAccount"] button,
        [data-localization-key*="delete_account"] button,
        button[data-variant="destructive"],
        div[data-testid*="delete"] button,
        .cl-profileSection__danger button,
        .cl-formButtonPrimary__deleteAccount {
          background-color: hsl(var(--destructive)) !important;
          color: hsl(var(--destructive-foreground)) !important;
          font-weight: 600 !important;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1) !important;
        }

        /* Hover state for delete button */
        [data-localization-key*="deleteAccount"] button:hover,
        [data-localization-key*="delete_account"] button:hover,
        button[data-variant="destructive"]:hover,
        div[data-testid*="delete"] button:hover,
        .cl-profileSection__danger button:hover,
        .cl-formButtonPrimary__deleteAccount:hover {
          background-color: hsl(var(--destructive) / 0.9) !important;
        }

        /* Ensure connected account provider names (Google, Microsoft, etc.) are white/visible */
        .cl-socialButtonsBlockButton,
        .cl-accordionTriggerButton,
        .cl-userPreviewMainIdentifier,
        [data-localization-key*="socialButtonsBlockButton"],
        .cl-providerIcon + span,
        .cl-socialButtonsProviderName {
          color: hsl(var(--foreground)) !important;
          font-weight: 500 !important;
        }

        /* Ensure Primary badge has white text on primary background */
        .cl-badge,
        [data-localization-key*="badge"] {
          background-color: hsl(var(--primary)) !important;
          color: hsl(var(--primary-foreground)) !important;
          border: none !important;
        }
      `}</style>

      <div className="flex min-h-[calc(100vh-8rem)] items-start justify-center p-4">
        <UserProfile
        appearance={{
          variables: {
            // Colors mapped to app's theme variables
            colorBackground: "hsl(var(--background))",
            colorInputBackground: "hsl(var(--card))",
            colorInputText: "hsl(var(--foreground))",
            colorPrimary: "hsl(var(--primary))",
            colorText: "hsl(var(--foreground))",
            colorTextSecondary: "hsl(var(--muted-foreground))",
            colorDanger: "hsl(var(--destructive))",
            colorSuccess: "hsl(var(--primary))",
            colorWarning: "hsl(var(--accent))",

            // Border and radius
            borderRadius: "var(--radius)",

            // Font settings
            fontFamily: "var(--font-sans)",
            fontSize: "0.875rem",
            fontWeight: {
              normal: 400,
              medium: 500,
              semibold: 600,
              bold: 700,
            },
          },
          elements: {
            // Root container
            rootBox: "mx-auto w-full",

            // Main card styling
            card: "bg-card text-card-foreground border border-border shadow-lg",

            // Header elements
            navbar: "bg-card border-b border-border",
            navbarButton: "text-muted-foreground hover:text-foreground hover:bg-accent data-[active]:bg-accent data-[active]:text-accent-foreground",
            headerTitle: "text-foreground font-semibold",
            headerSubtitle: "text-muted-foreground",

            // Page content
            page: "bg-card",
            pageScrollBox: "bg-card",

            // Form elements
            formFieldInput: "bg-card text-foreground border-input focus:border-ring focus:ring-ring",
            formFieldLabel: "text-foreground font-medium",
            formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary/90",
            formButtonReset: "text-muted-foreground hover:text-foreground hover:bg-accent",

            // Profile sections
            profileSection: "border-b border-border last:border-0",
            profileSectionTitle: "text-foreground font-semibold",
            profileSectionTitleText: "text-foreground",
            profileSectionSubtitle: "text-muted-foreground",
            profileSectionContent: "text-foreground",

            // Buttons in profile sections
            profileSectionPrimaryButton: "bg-primary text-primary-foreground hover:bg-primary/90",

            // Delete account button - multiple targeting approaches for red styling
            profileSectionPrimaryButton__deleteAccount: "!bg-destructive !text-destructive-foreground hover:!bg-destructive/90 !font-semibold !shadow-md mt-0 transition-colors",
            formButtonPrimary__deleteAccount: "!bg-destructive !text-destructive-foreground hover:!bg-destructive/90 !font-semibold",
            profileSection__danger: "[&>h2]:hidden [&_button]:!bg-destructive [&_button]:!text-destructive-foreground", // Hide duplicate heading and force button colors
            formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary/90 data-[variant=destructive]:!bg-destructive data-[variant=destructive]:!text-destructive-foreground",

            // Badges and tags - solid primary background with white text for high contrast
            badge: "bg-primary text-primary-foreground border-0 font-medium px-2.5 py-0.5 shadow-sm",

            // Avatar upload button - make more visible
            fileDropAreaButtonPrimary: "!bg-primary !text-primary-foreground hover:!bg-primary/90 font-medium",
            avatarImageActionsUpload: "!bg-primary !text-primary-foreground hover:!bg-primary/90",
            fileDropAreaHint: "text-muted-foreground",

            // Tables (for sessions)
            table: "border-border",
            tableHead: "bg-muted text-muted-foreground",
            tableBody: "bg-card",
            tableCell: "border-border text-foreground",

            // Alert/notification boxes
            alert: "bg-accent border-border text-foreground",
            alertWarning: "bg-destructive/10 border-destructive/20 text-destructive",

            // Avatar upload
            avatarBox: "border-border",
            avatarImage: "border-border",
            avatarImageActions: "gap-2",
            avatarImageActionsRemove: "!bg-destructive/10 !text-destructive hover:!bg-destructive/20 border border-destructive/20",

            // Connected accounts - ensure provider names are visible
            accordionTriggerButton: "hover:bg-accent text-foreground font-medium",
            accordionContent: "bg-card border-t border-border",
            providerIcon: "text-foreground",
            userPreviewMainIdentifier: "text-foreground font-medium",
            socialButtonsBlockButton: "text-foreground hover:bg-accent",
            socialButtonsBlockButtonText: "text-foreground font-medium",
            socialButtonsProviderName: "text-foreground font-medium",
            userPreviewSecondaryIdentifier: "text-muted-foreground",

            // Modal/dialog overlays
            modalBackdrop: "bg-background/80 backdrop-blur-sm",
            modalContent: "bg-card border border-border shadow-2xl",

            // Dividers
            dividerLine: "bg-border",
            dividerText: "text-muted-foreground bg-card",

            // Footer
            footer: "bg-card border-t border-border",
            footerAction: "bg-card",
            footerActionText: "text-muted-foreground",
            footerActionLink: "text-primary hover:text-primary/90",

            // Identity preview (email, phone display)
            identityPreview: "bg-muted border-border",
            identityPreviewText: "text-foreground",
            identityPreviewEditButton: "text-primary hover:text-primary/90",

            // OTP/verification inputs
            otpCodeFieldInput: "bg-card text-foreground border-input focus:border-ring",

            // Scrollbar styling for long lists
            scrollArea: "[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-muted [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30 [&::-webkit-scrollbar-thumb]:rounded-full",
          },
        }}
          routing="path"
          path="/profile"
        />
      </div>
    </>
  );
}
