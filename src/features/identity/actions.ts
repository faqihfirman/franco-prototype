"use server";
import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HOME_BY_ROLE, type RoleCode } from "./types";

export type LoginState = { error?: string };

const schema = z.object({ username: z.string().min(1), password: z.string().min(1) });

/** Server action login. Cocok dengan useActionState. Berhasil: redirect ke halaman awal peran. */
export async function loginAction(_prev: LoginState | null, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({
    username: String(formData.get("username") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { error: "Isi username dan password." };
  const user = await prisma.app_user.findUnique({
    where: { username: parsed.data.username },
    select: { role: { select: { code: true } } },
  });
  const target = user ? HOME_BY_ROLE[user.role.code as RoleCode] : "/beranda";
  try {
    await signIn("credentials", { ...parsed.data, redirectTo: target });
  } catch (e) {
    if (e instanceof AuthError) return { error: "Username atau password salah." };
    throw e; // redirect Next
  }
  return {};
}

/** Varian objek: loginWithCredentials({ username, password }). */
export async function loginWithCredentials(input: { username: string; password: string }): Promise<LoginState> {
  const fd = new FormData();
  fd.set("username", input.username);
  fd.set("password", input.password);
  return loginAction(null, fd);
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
