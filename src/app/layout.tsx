// ============================================================
// Root Layout
// ============================================================
// Dark-only premium layout with Inter font, Framer Motion,
// and Sonner toasts.
// ============================================================

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "TempMail Pro — Disposable Email Service",
    template: "%s | TempMail Pro",
  },
  description:
    "Protect your real inbox from spam and data leaks. Generate instant disposable email addresses that self-destruct. No sign-up required.",
  keywords: [
    "temporary email",
    "disposable email",
    "temp mail",
    "throwaway email",
    "spam protection",
    "email privacy",
    "anonymous email",
  ],
  authors: [{ name: "TempMail Pro" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "TempMail Pro",
    title: "TempMail Pro — Disposable Email Service",
    description:
      "Protect your real inbox from spam. Generate instant disposable email addresses.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TempMail Pro — Disposable Email Service",
    description:
      "Protect your real inbox from spam. Generate instant disposable email addresses.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} font-sans antialiased relative`}
      >
        <TooltipProvider delayDuration={200}>
          <div className="relative z-10 min-h-screen flex flex-col">
            {children}
          </div>
        </TooltipProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "rgba(15, 15, 25, 0.95)",
              backdropFilter: "blur(20px)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              color: "white",
            },
          }}
          richColors
          closeButton
        />
      </body>
    </html>
  );
}
