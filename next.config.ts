// ============================================================
// Next.js Configuration
// ============================================================

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ─── Server External Packages ──────────────────────────
  serverExternalPackages: ["mailparser", "dompurify", "jsdom"],

  // ─── Image Optimization ────────────────────────────────
  images: {
    domains: [],
    formats: ["image/avif", "image/webp"],
  },

  // ─── Security Headers ──────────────────────────────────
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        source: "/api/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate",
          },
        ],
      },
    ];
  },

  // ─── Redirects ─────────────────────────────────────────
  async redirects() {
    return [];
  },

  // ─── Webpack Config ────────────────────────────────────
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Exclude server-only packages from client bundle
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        crypto: false,
      };
    }
    return config;
  },
};

export default nextConfig;
