import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Semua halaman dinamis per sesi (cookies), jadi cache components dimatikan.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
