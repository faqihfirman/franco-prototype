"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const KEY = "franco.sidebar.open";
const EVT = "franco:sidebar";
const Ctx = createContext<{ open: boolean; toggle: () => void }>({ open: true, toggle: () => {} });

function read() {
  try { return localStorage.getItem(KEY) !== "0"; } catch { return true; }
}
function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
}

/** Status buka/tutup sidebar desktop. Disimpan di localStorage sebagai kenyamanan saja. */
export function SidebarProvider({ children }: { children: ReactNode }) {
  const open = useSyncExternalStore(subscribe, read, () => true);
  const toggle = () => {
    try { localStorage.setItem(KEY, open ? "0" : "1"); } catch {}
    window.dispatchEvent(new Event(EVT));
  };
  return <Ctx.Provider value={{ open, toggle }}>{children}</Ctx.Provider>;
}

export function SidebarAside({ children }: { children: ReactNode }) {
  const { open } = useContext(Ctx);
  return (
    <aside
      aria-hidden={!open}
      className={cn("sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-hidden border-r bg-sidebar p-4", open && "lg:flex")}
    >
      {children}
    </aside>
  );
}

export function SidebarToggle() {
  const { open, toggle } = useContext(Ctx);
  return (
    <Button type="button" variant="ghost" size="icon" className="hidden lg:inline-flex" onClick={toggle}
      aria-label={open ? "Tutup sidebar" : "Buka sidebar"} aria-expanded={open} title={open ? "Tutup sidebar" : "Buka sidebar"}>
      {open ? <PanelLeftClose aria-hidden /> : <PanelLeftOpen aria-hidden />}
    </Button>
  );
}
