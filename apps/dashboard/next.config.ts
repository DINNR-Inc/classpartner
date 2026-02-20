import path from "path";
import type { NextConfig } from "next";

const canvasShimRelative = "./src/lib/pdf/canvas-shim.ts";
const canvasShimAbsolute = path.resolve(__dirname, "src/lib/pdf/canvas-shim.ts");

const nextConfig: NextConfig = {
  // Standalone mode for running Next.js as a server inside Electron
  // This enables full Clerk authentication and server-side features
  output: "standalone",
  images: { unoptimized: true },

  // 👇 silences the "inferred workspace root" warning
  turbopack: {
    root: __dirname,
    resolveAlias: {
      canvas: canvasShimRelative,
    },
  },

  // Optional: don’t fail production builds on ESLint issues
  // eslint: { ignoreDuringBuilds: true },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve = config.resolve ?? {};
      config.resolve.alias = config.resolve.alias ?? {};
      config.resolve.alias.canvas = canvasShimAbsolute;
    }
    return config;
  },
};

export default nextConfig;
