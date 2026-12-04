"use client";

import { Building2, Eye, EyeOff, HardHat, LineChart, Loader2, Truck, type LucideIcon } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { loginAction } from "@/features/identity/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Role = {
  id: string;
  title: string;
  icon: LucideIcon;
  options: { label: string; username: string }[];
};

const ROLES: Role[] = [
  { id: "client", title: "Client", icon: Building2, options: [{ label: "Client A", username: "client-a@franco.com" }, { label: "Client B", username: "client-b@franco.com" }] },
  { id: "foreman", title: "Foreman", icon: HardHat, options: [{ label: "Foreman", username: "foreman@franco.com" }] },
  { id: "management", title: "Management", icon: LineChart, options: [{ label: "Management", username: "management@franco.com" }] },
  { id: "transporter", title: "Transportir", icon: Truck, options: [{ label: "Admin", username: "transporter@franco.com" }, { label: "Driver", username: "driver@franco.com" }] },
];

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const userRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  function submitAs(username: string) {
    if (!userRef.current || !passRef.current) return;
    userRef.current.value = username;
    passRef.current.value = "franco123";
    setBusy(username);
    formRef.current?.requestSubmit();
  }

  const current = ROLES.find((r) => r.id === open);

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} action={action} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="username">Email</Label>
          <Input id="username" name="username" ref={userRef} autoComplete="username" placeholder="anda@franco.com" aria-invalid={state?.error ? true : undefined} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input id="password" name="password" ref={passRef} type={show ? "text" : "password"} autoComplete="current-password" className="pr-12" aria-invalid={state?.error ? true : undefined} />
            <Button type="button" variant="ghost" size="icon" className="absolute top-0 right-0 text-muted-foreground" aria-label={show ? "Sembunyikan password" : "Tampilkan password"} onClick={() => setShow((s) => !s)}>
              {show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </Button>
          </div>
        </div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && !busy ? <Loader2 aria-hidden className="animate-spin" /> : null}
          Masuk
        </Button>
        {state?.error ? <p role="alert" className="text-center text-sm text-danger">{state.error}</p> : null}
      </form>

      <div className="flex items-center gap-3 text-caption">
        <span className="h-px flex-1 bg-border" />
        atau masuk cepat sebagai
        <span className="h-px flex-1 bg-border" />
      </div>

      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          {ROLES.map(({ id, title, icon: Icon, options }) => (
            <Button
              key={id}
              type="button"
              variant="outline"
              disabled={pending}
              aria-expanded={options.length > 1 ? open === id : undefined}
              className={cn("min-w-0", open === id && "bg-muted")}
              onClick={() => (options.length > 1 ? setOpen((o) => (o === id ? null : id)) : submitAs(options[0].username))}
            >
              {pending && busy === options[0].username && options.length === 1 ? <Loader2 aria-hidden className="animate-spin" /> : <Icon aria-hidden />}
              <span className="truncate">{title}</span>
            </Button>
          ))}
        </div>
        {current ? (
          <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label={`Pilih akun ${current.title}`}>
            {current.options.map((o) => (
              <Button key={o.username} type="button" variant="secondary" disabled={pending} className="rounded-full px-4" onClick={() => submitAs(o.username)}>
                {pending && busy === o.username ? <Loader2 aria-hidden className="animate-spin" /> : null}
                {o.label}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
