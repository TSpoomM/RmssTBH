import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.3.8.126"],
  experimental: { serverActions: { bodySizeLimit: "50mb" } },
};

export default nextConfig;
