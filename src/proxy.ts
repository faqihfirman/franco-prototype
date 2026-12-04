import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

type Role = "CLIENT" | "FOREMAN" | "MANAGEMENT" | "TRANSPORTER" | "DRIVER";

const HOME: Record<Role, string> = {
  CLIENT: "/beranda", FOREMAN: "/beranda", MANAGEMENT: "/beranda",
  TRANSPORTER: "/beranda", DRIVER: "/pengiriman",
};

/** Awalan route per peran. Route yang tidak terdaftar butuh login saja. */
const ALLOWED: Record<Role, string[]> = {
  CLIENT: ["/beranda", "/pesanan", "/dokumen", "/invoice", "/pelacakan", "/laporan", "/ketelusuran"],
  FOREMAN: ["/beranda", "/stok", "/lo", "/pesanan", "/dokumen", "/laporan", "/laporan-stok", "/ketelusuran", "/ocr"],
  MANAGEMENT: ["/beranda", "/pesanan", "/armada", "/stok", "/lo", "/dokumen", "/invoice", "/laporan", "/laporan-stok", "/ketelusuran", "/master-data", "/pelacakan", "/ocr"],
  TRANSPORTER: ["/beranda", "/penugasan", "/armada", "/pengiriman", "/invoice"],
  DRIVER: ["/pengiriman", "/riwayat", "/akun"],
};
const RESTRICTED = new Set(Object.values(ALLOWED).flat());
const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

export const proxy = auth((req) => {
  const path = req.nextUrl.pathname;
  const role = (req.auth as unknown as { claims?: { role?: Role } } | null)?.claims?.role;
  if (path === "/login") {
    return role ? NextResponse.redirect(new URL(HOME[role], req.url)) : NextResponse.next();
  }
  if (!role) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Silakan masuk terlebih dahulu." } }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (path === "/") return NextResponse.redirect(new URL(HOME[role], req.url));
  const restricted = [...RESTRICTED].some((p) => under(path, p));
  if (restricted && !ALLOWED[role].some((p) => under(path, p))) {
    return NextResponse.redirect(new URL(HOME[role], req.url));
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|icons|uploads|manifest.webmanifest|sw.js).*)"],
};
