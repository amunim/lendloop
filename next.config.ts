import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev badge sits bottom-left by default, on top of the sidebar's user card.
  devIndicators: { position: "bottom-right" },
  // The landing page is a static file (public/index.html); the app lives under its own routes.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }], afterFiles: [], fallback: [] };
  },
};

export default nextConfig;
