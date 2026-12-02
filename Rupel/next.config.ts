import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The old Vercel address forwards to the real domain (preview URLs have other hostnames and are not affected).
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'rupel.vercel.app' }],
        destination: 'https://rupel.app/:path*',
        permanent: false,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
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
