import PerformanceVitals from "@/components/PerformanceVitals";
import BackToTop from "@/components/BackToTop";
import SiteSearch from "@/components/SiteSearch";
import "./checklist.css";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./design-system.css";
import "./studio-workspaces.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HeatmapPreview from "@/components/HeatmapPreview";
import SiteAnalytics from "@/components/SiteAnalytics";
import { headers } from "next/headers";
import { Suspense } from "react";
import PageLoading from "@/components/PageLoading";

const uiFont = localFont({
  src: "./fonts/plus-jakarta-latin.woff2",
  weight: "400 800",
  variable: "--font-archivo",
  display: "swap",
});
const headlineFont = localFont({
  src: "./fonts/outfit-latin.woff2",
  weight: "400 800",
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://ilovemocks.in"),
  title: {
    default: "iLoveMocks: All Indian Mock Exams",
    template: "%s | ILoveMocks",
  },
  description:
    "Prepare for your exams with full-length mocks, sectional tests, previous year papers, daily practice and detailed results.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const incoming = await headers();
  const nonce=incoming.get("x-nonce")||undefined;
  const preview = incoming.get("x-heatmap-preview") === "1";
  // Resolve the account header before emitting its following siblings. A streamed
  // header boundary can move the hydration cursor into main when it resolves
  // during an early header interaction. getUser remains request-cached.
  const header = await Header();
  return (
    <html
      lang="en-IN"
      data-theme="light"
      className={uiFont.variable + " " + headlineFont.variable}
      suppressHydrationWarning
      data-heatmap-preview={preview || undefined}
    >
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta httpEquiv="X-Content-Type-Options" content="nosniff" />
        <meta httpEquiv="Referrer-Policy" content="strict-origin-when-cross-origin" />
        <meta httpEquiv="Permissions-Policy" content="camera=(), microphone=(), geolocation=(), payment=()" />
        <script
          suppressHydrationWarning
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('testking:theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}",
          }}
        />
        {/* Fonts are served locally; builds do not contact Google. */}
        <link rel="preconnect" href="https://mnsdjtmmljgnhghmawgs.supabase.co" />
        {/* Favicon / website logo in browser tab */}
        <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2" />
        <link rel="shortcut icon" type="image/svg+xml" href="/favicon.svg?v=2" />
      </head>
      <body className="site-shell">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {header}
        <main id="main-content" tabIndex={-1}>
          {/* Keep a stable hydration boundary while the route's streamed loading
              segment is replaced. The shared shell must not finish hydrating
              main before that segment's client tree is available. */}
          <Suspense fallback={<PageLoading/>}>{children}</Suspense>
        </main>
        {preview ? <HeatmapPreview/> : <><SiteAnalytics /><PerformanceVitals/></>}
        <Footer />
        <BackToTop/>
        <SiteSearch/>
      </body>
    </html>
  );
}
