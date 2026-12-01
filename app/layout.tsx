import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "TestKing — Free SNAP 2026 Mock Tests",
  description:
    "Full-length SNAP 2026 mock tests on the real exam interface: 60 questions, 60 minutes, +1 / -0.25 marking, with AI explanations.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ink font-sans text-[#e7ebf3] antialiased">
        <Header />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
