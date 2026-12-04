import type { NextAuthConfig } from "next-auth";
import type { RoleCode } from "@/features/identity/types";

type Claims = {
  userId?: string; role?: RoleCode; clientId?: string | null; siteId?: string | null;
  transporterId?: string | null; driverId?: string | null; username?: string;
};

/** Konfigurasi tanpa akses database, dipakai bersama oleh proxy dan auth.ts. */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  providers: [],
  trustHost: true,
  callbacks: {
    jwt({ token, user }) {
      if (user) Object.assign(token, (user as unknown as { claims: Claims }).claims);
      return token;
    },
    session({ session, token }) {
      Object.assign(session, { claims: token });
      return session;
    },
  },
} satisfies NextAuthConfig;
