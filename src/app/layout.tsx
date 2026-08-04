import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Space_Grotesk } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ServerStatusChecker } from "@/components/providers/server-status-checker";
import { PWARegister } from "@/components/pwa-register";
import { DevToolsProtection } from "@/components/security/devtools-protection";

// Geist ships with the package rather than being fetched from Google Fonts, so
// there is no network hop at build or runtime and no flash of fallback text.
// Geist Mono carries the tabular figures used across marks and fee tables.

// Space Grotesk is the display face - the brand wordmark only, never body copy.
// next/font downloads and self-hosts it at build time, so the runtime still
// makes no request to Google; the font file ships from our own origin.
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-display",
  display: "swap",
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
  // `maximumScale: 1` was here to stop iOS from zooming when an input takes
  // focus. Safari has ignored that lock since iOS 10, so it never worked - it
  // only took pinch-zoom away from everyone. Inputs are 16px on small screens
  // instead, which is what actually stops the focus zoom.
  viewportFit: "cover",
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
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} ${spaceGrotesk.variable} font-sans antialiased`}
        suppressHydrationWarning
      >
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
