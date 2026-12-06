import path from "node:path";

const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(process.cwd()),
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
  // Keep document parsers out of the webpack bundle so their assets resolve at runtime.
  serverExternalPackages: ["pdf-parse", "mammoth"],
  // Experimental: optimize package imports
  experimental: {
    optimizePackageImports: ["@supabase/ssr", "@supabase/supabase-js"],
  },
  // Security headers
  async headers() {
    const posthogOrigin = process.env.NEXT_PUBLIC_POSTHOG_HOST === "https://eu.i.posthog.com" ? "https://eu.posthog.com" : "https://us.posthog.com";
    const csp =
      "default-src 'self'; " +
      "script-src 'self' 'unsafe-inline' " + (process.env.NODE_ENV === "development" ? "'unsafe-eval' " : "") + "https://mnsdjtmmljgnhghmawgs.supabase.co https://www.googletagmanager.com https://us-assets.i.posthog.com https://eu-assets.i.posthog.com; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' https://fonts.gstatic.com data:; " +
      "img-src 'self' data: https:; " +
      "connect-src 'self' https://mnsdjtmmljgnhghmawgs.supabase.co https://*.supabase.co https://www.googletagmanager.com https://www.google-analytics.com https://us.i.posthog.com https://eu.i.posthog.com https://us-assets.i.posthog.com https://eu-assets.i.posthog.com; " +
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self';";
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: csp,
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
      // Only the public pages used by heatmaps may be embedded by our provider.
      ...["/", "/exams", "/exams/:slug", "/tests/:slug"].map(source => ({
        source,
        headers: [{ key: "Content-Security-Policy", value: csp.replace("frame-ancestors 'none'", `frame-ancestors ${posthogOrigin}`) }],
      })),
      ...["/admin/:path*", "/api/:path*", "/analysis/:path*", "/analytics-preferences", "/auth/:path*", "/calendar", "/dashboard", "/exam/:path*", "/forgot-password", "/guest-signup", "/incorrect-questions", "/leaderboard/:path*", "/login", "/notebook", "/personalized-mock/:path*", "/planner", "/register", "/reset-password", "/results/:path*"].map(source => ({
        source,
        headers: [{ key: "X-Frame-Options", value: "DENY" }],
      })),
    ];
  },
};

export default nextConfig;
