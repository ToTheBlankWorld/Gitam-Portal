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
  title: "GitamRepo G-Repo | Score Smarter. Study Faster.",
  description:
    "Your partner for exam success. Access attendance, results, timetable, and more with a better student experience.",
  keywords: [
    "GitamRepo",
    "GITAM",
    "student portal",
    "attendance",
    "results",
    "exam preparation",
  ],
  authors: [{ name: "GitamRepo" }],
  creator: "GitamRepo",
  publisher: "GitamRepo",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://grepo.gitamrepo.in",
    siteName: "GitamRepo G-Repo",
    title: "GitamRepo G-Repo | Score Smarter. Study Faster.",
    description:
      "Your partner for exam success. Access attendance, results, timetable, and more.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "GitamRepo G-Repo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GitamRepo G-Repo | Score Smarter. Study Faster.",
    description:
      "Your partner for exam success. Access attendance, results, timetable, and more.",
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
