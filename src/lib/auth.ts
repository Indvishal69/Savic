// ============================================================
// NextAuth.js v5 Configuration
// ============================================================
// Placeholder for future user accounts.
// Currently, access is IP-based (no login required).
// Prepared for Google/GitHub OAuth in the future.
// ============================================================

import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";

export const authConfig: NextAuthConfig = {
  providers: [], // Add providers later (Google, GitHub, etc.)
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      // For now, allow all access (no auth required for temp mail)
      return true;
    },
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export const { handlers, signIn, signOut, auth } = NextAuth(authConfig);
