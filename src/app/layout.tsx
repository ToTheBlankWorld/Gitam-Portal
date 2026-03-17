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
  metadataBase: new URL("https://gitamrepo.vercel.app"),
  title: "GitamRepo | GITAM Student Search Platform",
  description: "Search GITAM student records easily with GitamRepo - your student search platform for GITAM University.",
  applicationName: "GitamRepo",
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
    siteName: "GitamRepo",
    title: "GitamRepo",
    description: "Search GITAM student records easily",
    images: [
      {
        url: "/icon.png",
        width: 512,
        height: 512,
        alt: "GitamRepo Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GitamRepo",
    description: "Search GITAM students easily",
    images: ["/icon.png"],
  },
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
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
      <head>
        {/* Organization Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "GitamRepo",
              url: "https://gitamrepo.vercel.app",
              logo: "https://gitamrepo.vercel.app/icon.png",
            }),
          }}
        />
        {/* WebSite Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "GitamRepo",
              url: "https://gitamrepo.vercel.app",
            }),
          }}
        />
      </head>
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
