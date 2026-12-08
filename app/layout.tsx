import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./design-system.css";
import "./studio-workspaces.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import SiteAnalytics from "@/components/SiteAnalytics";
import { headers } from "next/headers";
import {getUser} from "@/lib/supabase/server";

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
  title: {
    default: "ILoveMocks — Free Mock Tests & Exam Practice",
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
  const nonce=(await headers()).get("x-nonce")||undefined;
  const {data:{user}}=await getUser();
  return (
    <html
      lang="en-IN"
      data-theme="light"
      className={uiFont.variable + " " + headlineFont.variable}
      suppressHydrationWarning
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
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="shortcut icon" type="image/svg+xml" href="/favicon.svg" />
      </head>
      <body className="site-shell">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <Header />
        <main id="main-content">{children}</main>
        <Footer />
        <AnalyticsTracker authenticated={Boolean(user)} />
        <SiteAnalytics />
      </body>
    </html>
  );
}
