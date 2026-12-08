import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{
      source: "/social/base-dashboard-v1.png",
      destination: "/social/tallyara-v1.png",
      permanent: true,
    }];
  },
};

export default nextConfig;
