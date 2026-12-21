import path from "node:path";

const nextConfig = {
  // Bump only when public page layouts change, not for backend-only releases.
  env: { NEXT_PUBLIC_HEATMAP_VERSION: "studio-2026-12-search-dialog" },
  reactStrictMode: true,
  // Resolve route metadata before streaming so missing public slugs return HTTP 404.
  htmlLimitedBots: /.*/,
  outputFileTracingRoot: path.join(process.cwd()),
  outputFileTracingIncludes: { "/api/admin/practice-library/*": ["./data/upcoming-exams/banks/*.csv"] },
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "mnsdjtmmljgnhghmawgs.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  compress: true,
  poweredByHeader: false,
  // Experimental: optimize package imports
  experimental: {
    serverActions:{bodySizeLimit:"4mb"},
    optimizePackageImports: ["@supabase/ssr", "@supabase/supabase-js"],
  },
  async redirects() {
    return [
      { source: "/exams/:slug", destination: "/:slug-mock-test", statusCode: 301 },
      { source: "/guides/pattern", destination: "/snap-exam-pattern", statusCode: 301 },
      { source: "/guides/syllabus", destination: "/snap-syllabus", statusCode: 301 },
    ];
  },
  // Security headers
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
        ],
      },
      ...["/admin/:path*", "/api/:path*", "/analysis/:path*", "/analytics-preferences", "/auth/:path*", "/calendar", "/dashboard", "/exam/:path*", "/forgot-password", "/guest-signup", "/incorrect-questions", "/leaderboard/:path*", "/login", "/notebook", "/personalized-mock/:path*", "/planner", "/register", "/reset-password", "/results/:path*"].map(source => ({
        source,
        headers: [{ key: "X-Frame-Options", value: "DENY" }],
      })),
    ];
  },
};

export default nextConfig;
