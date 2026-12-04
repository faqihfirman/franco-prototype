"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isGroup, NAV, type NavGroup, type NavItem, type Role } from "@/components/shell/nav-config";
import { cn } from "@/lib/utils";

const linkCls = (active: boolean) =>
  cn(
    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors lg:min-h-8",
    active ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );
const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function Item({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} className={linkCls(active)}>
      <Icon aria-hidden className="size-4 shrink-0" />
      {item.label}
    </Link>
  );
}

/** Grup: judul teks kecil saja (bukan tombol), halaman di bawahnya masing-masing berikon. */
function Group({ group, pathname }: { group: NavGroup; pathname: string }) {
  return (
    <div role="group" aria-label={group.label} className="mt-3 flex flex-col gap-0.5">
      <p className="px-3 pb-1 text-caption font-medium">{group.label}</p>
      {group.children.map((c) => <Item key={c.href} item={c} pathname={pathname} />)}
    </div>
  );
}

export function SidebarNav({ role }: { role: Role; activeHref?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu utama" className="flex flex-col gap-0.5">
      {NAV[role].map((e) => (isGroup(e) ? <Group key={e.label} group={e} pathname={pathname} /> : <Item key={e.href} item={e} pathname={pathname} />))}
    </nav>
  );
}
