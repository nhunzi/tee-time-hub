import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Drive-time tables (lib/drive.ts reads them from disk at run time) ship with every server route.
  outputFileTracingIncludes: { "/**": ["./data/drive/**"] },
};

export default nextConfig;
