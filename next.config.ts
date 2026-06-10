import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Transpile the shared package (TypeScript source, no pre-build step)
  transpilePackages: ["@yht/shared"],

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
        pathname: "/**",
      },
    ],
  },

  // Allow large file uploads for dish images (max 6MB)
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },

  // Allow LAN access during development (tablet/mobile testing)
  allowedDevOrigins: ["192.168.29.183"],
};

export default nextConfig;
