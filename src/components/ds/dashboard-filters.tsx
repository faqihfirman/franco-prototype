"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

const SELECT = "h-11 min-w-0 rounded-lg border border-input bg-transparent px-3 text-field outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:h-8";
type Opt = { id: string; name: string };

/** Filter site dan client untuk Management. Menulis ke URL, jadi dashboard bisa dibagikan. */
export function DashboardFilters({ sites, clients }: { sites: Opt[]; clients: Opt[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  function set(key: string, v: string) {
    const next = new URLSearchParams(params.toString());
    if (v) next.set(key, v); else next.delete(key);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }
  const active = params.get("site") || params.get("client");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Site" value={params.get("site") ?? ""} onChange={(e) => set("site", e.target.value)} className={SELECT}>
        <option value="">Semua site</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select aria-label="Client" value={params.get("client") ?? ""} onChange={(e) => set("client", e.target.value)} className={SELECT}>
        <option value="">Semua client</option>{clients.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {active ? <button type="button" onClick={() => { set("site", ""); set("client", ""); }} className="min-h-9 px-2 text-sm text-muted-foreground hover:text-foreground">Atur ulang</button> : null}
    </div>
  );
}
