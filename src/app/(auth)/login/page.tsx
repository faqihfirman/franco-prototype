import Image from "next/image";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/shell/brand-logo";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { getSession, HOME_BY_ROLE } from "@/features/identity";
import { LoginForm } from "./login-form";

export const metadata = { title: "Masuk | Franco" };

export default async function LoginPage() {
  const u = await getSession();
  if (u) redirect(HOME_BY_ROLE[u.role]);
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative h-28 lg:h-auto">
        <Image src="/login-photo.jpg" alt="" fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        <div aria-hidden className="absolute inset-0 bg-black/30" />
        <BrandLogo className="absolute top-4 left-4 [&]:text-white lg:top-6 lg:left-6" />
      </div>
      <section className="relative flex flex-col items-center justify-center px-4 py-10 sm:px-6">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <div className="flex w-full max-w-[420px] flex-col gap-6">
          <div className="flex flex-col gap-2 text-center">
            <h1 className="text-h1 sm:text-3xl">Selamat datang kembali</h1>
            <p className="text-sm text-muted-foreground">Masuk ke akun Franco untuk melanjutkan.</p>
          </div>
          <LoginForm />
          <p className="text-center text-caption">Prototipe RPLL Kelompok 4</p>
        </div>
      </section>
    </main>
  );
}
