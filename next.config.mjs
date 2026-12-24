import withPWAInit from "next-pwa";

// GitHub Pages project sites live under /<repo-name>; the CI workflow sets this.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: false, // registered manually (see src/lib/pwa/register-sw.ts)
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  buildExcludes: [/app-build-manifest\.json$/, /middleware-manifest\.json$/],
  fallbacks: {
    document: `${basePath}/offline.html`,
  },
  runtimeCaching: [
    {
      // Pages: network first, fall back to cache when offline
      urlPattern: ({ request }) => request.mode === "navigate",
      handler: "NetworkFirst",
      options: {
        cacheName: "langaroo-pages",
        networkTimeoutSeconds: 5,
        expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
      },
    },
    {
      // Static assets (JS, CSS, fonts, images, pdf.js data): serve from cache, refresh in background
      urlPattern: /\.(?:css|js|mjs|woff2?|png|jpe?g|svg|ico|webp|json|bcmap|pfb)$/i,
      handler: "StaleWhileRevalidate",
      options: {
        cacheName: "langaroo-assets",
        expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
      },
    },
  ],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  basePath,
  images: { unoptimized: true },
};

export default withPWA(nextConfig);

