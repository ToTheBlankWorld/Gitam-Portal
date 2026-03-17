import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ServerStatusChecker } from "@/components/providers/server-status-checker";
import { PWARegister } from "@/components/pwa-register";
import { DevToolsProtection } from "@/components/security/devtools-protection";

// Using Inter font with robust fallbacks for when Google Fonts fails
// If download fails, these system fonts will be used instead
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  fallback: [
    "-apple-system",
    "BlinkMacSystemFont",
    "Segoe UI",
    "Roboto",
    "Oxygen",
    "Ubuntu",
    "Cantarell",
    "sans-serif",
  ],
  preload: true,
  display: "swap", // Show fallback text immediately while font loads
  adjustFontFallback: true, // Auto-adjust line heights for fallback fonts
});

export const metadata: Metadata = {
  title: "GitamRepo | GITAM Student Search Platform - Gitamrepo",
  description:
    "GitamRepo is a student search platform for GITAM University. Find students, access attendance, results, timetable, and more. Your partner for exam success with gitamrepo.",
  keywords: [
    "gitamrepo",
    "GitamRepo",
    "gitam repo",
    "gitam student search",
    "GITAM",
    "student portal",
    "attendance",
    "results",
    "exam preparation",
    "GITAM University",
  ],
  authors: [{ name: "GitamRepo" }],
  creator: "GitamRepo",
  publisher: "GitamRepo",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://gitamrepo.vercel.app",
    siteName: "GitamRepo - GITAM Student Search",
    title: "GitamRepo | GITAM Student Search Platform",
    description:
      "GitamRepo is a student search platform for GITAM University. Find students and access academic information with gitamrepo.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "GitamRepo - GITAM Student Search Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GitamRepo | GITAM Student Search Platform",
    description:
      "GitamRepo is a student search platform for GITAM University. Find students and access academic information.",
    images: ["/og-image.png"],
  },
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon-16x16.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#121212",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`} suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange={false}
        >
          <ServerStatusChecker />
          <DevToolsProtection />
          <PWARegister />
          {children}
          <Toaster />
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  );
}
