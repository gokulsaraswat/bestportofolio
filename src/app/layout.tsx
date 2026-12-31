import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@gokulsaraswat/ui/tokens.css";
import "@gokulsaraswat/ui/styles.css";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "next-themes";
import { SkipToContent } from "@/components/site/skip-to-content";
import { LazyWidgets } from "@/components/site/lazy-widgets";
import { JsonLd } from "@/components/site/jsonld";
import { getPersonJsonLd } from "@/lib/jsonld";
import { SITE_URL } from "@/lib/site-url";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// No unverified employer/metric claims in metadata: employer is Ft-confirmed
// content (profile DB) or absent, never a hardcoded fallback.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Gokul Saraswat | Backend SDE — Java / Spring Boot",
    template: "%s | Gokul Saraswat",
  },
  description:
    "Backend SDE — Java / Spring Boot. APIs and services that stay up when traffic doesn't stay down: microservices, Kafka, Redis and system design.",
  keywords: [
    "Gokul Saraswat",
    "Backend SDE",
    "Java",
    "Spring Boot",
    "Microservices",
    "Kafka",
    "Redis",
    "System Design",
    "Portfolio",
  ],
  authors: [{ name: "Gokul Saraswat" }],
  creator: "Gokul Saraswat",
  alternates: { canonical: "/", types: { "application/rss+xml": "/feed.xml" } },
  openGraph: {
    title: "Gokul Saraswat | Backend SDE — Java / Spring Boot",
    description:
      "APIs and services that stay up when traffic doesn't stay down.",
    url: SITE_URL,
    siteName: "Gokul Saraswat",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Gokul Saraswat | Backend SDE — Java / Spring Boot",
    description:
      "APIs and services that stay up when traffic doesn't stay down.",
    creator: "@gokulsaraswat",
  },
  robots: { index: true, follow: true },
  icons: { icon: "/logo.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Gokul Saraswat", statusBarStyle: "black-translucent" },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#101613" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const personJsonLd = await getPersonJsonLd();
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <JsonLd data={personJsonLd} />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
              <SkipToContent />
              {children}
              <Toaster />
              <LazyWidgets />
        </ThemeProvider>
      </body>
    </html>
  );
}