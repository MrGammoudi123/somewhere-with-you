import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    SWY_REVIEW_BUILD: process.env.CONTEXT === "deploy-preview" || process.env.SWY_VISUAL_PREVIEW === "true" ? "true" : "false",
  },
};

export default nextConfig;
