import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authConfig } from "./auth.config";

const schema = z.object({ username: z.string().min(1), password: z.string().min(1) });

class InvalidLogin extends CredentialsSignin {
  code = "invalid_credentials";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { username: {}, password: {} },
      async authorize(raw) {
        const parsed = schema.safeParse(raw);
        if (!parsed.success) throw new InvalidLogin();
        const u = await prisma.app_user.findUnique({
          where: { username: parsed.data.username.trim().toLowerCase() },
          include: { role: true, driver: true },
        });
        if (!u || !u.is_active) throw new InvalidLogin();
        if (!(await bcrypt.compare(parsed.data.password, u.password_hash))) throw new InvalidLogin();
        return {
          id: u.id,
          name: u.name,
          claims: {
            userId: u.id,
            username: u.username,
            role: u.role.code,
            clientId: u.client_id,
            siteId: u.site_id,
            transporterId: u.transporter_id ?? u.driver?.transporter_id ?? null,
            driverId: u.driver?.id ?? null,
          },
        };
      },
    }),
  ],
});
