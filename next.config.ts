import type { NextConfig } from "next";

const config: NextConfig = {
  // Keep next start and managed Next.js deployments on their native output.
  output: process.env.EDUPLAY_STANDALONE === "true" ? "standalone" : undefined,
  outputFileTracingIncludes: {
    // The administrator action discovers templates by reading the filesystem.
    "/*": ["./src/templates/*/meta.json"],
  },
};

export default config;
