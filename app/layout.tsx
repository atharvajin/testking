import type { Metadata } from "next";
import { Archivo, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import "./design-system.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import SiteAnalytics from "@/components/SiteAnalytics";
import { headers } from "next/headers";
import {getUser} from "@/lib/supabase/server";

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
  axes: ["wdth"],
});
const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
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
      className={archivo.variable + " " + sourceSerif.variable}
      suppressHydrationWarning
    >
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
        <meta httpEquiv="X-Content-Type-Options" content="nosniff" />
        <meta httpEquiv="Referrer-Policy" content="strict-origin-when-cross-origin" />
        <meta httpEquiv="Permissions-Policy" content="camera=(), microphone=(), geolocation=(), payment=()" />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('testking:theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}",
          }}
        />
        {/* Preconnect to Supabase and Google Fonts to reduce latency */}
        <link rel="preconnect" href="https://mnsdjtmmljgnhghmawgs.supabase.co" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Preload critical fonts */}
        <link rel="preload" as="font" href={`${archivo.variable}`} type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" as="font" href={`${sourceSerif.variable}`} type="font/woff2" crossOrigin="anonymous" />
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
