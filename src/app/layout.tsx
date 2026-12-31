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
import { getSiteSettings } from "@/lib/site-settings";
import { boolSetting, stringSetting } from "@/lib/settings-registry";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// Metadata is admin-editable (Settings > Profile/SEO): name + title,
// description, keywords, canonical origin, OG image, favicon, Twitter
// handle and index/follow all come from the settings registry, with
// the previous hardcoded copy as registry/default fallbacks. No
// unverified employer/metric claims: employer is Ft-confirmed content
// (profile DB) or absent, never a hardcoded fallback.
function validOrigin(value: string): string {
  try {
    const url = new URL(value)
    return url.protocol === "https:" ? url.origin : SITE_URL;
  } catch {
    return SITE_URL;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const name = typeof settings.name === "string" && settings.name ? settings.name : "Gokul Saraswat";
  const title = stringSetting(settings, "title");
  const description =
    stringSetting(settings, "description") ||
    "Backend SDE — Java / Spring Boot. APIs and services that stay up when traffic doesn't stay down: microservices, Kafka, Redis and system design.";
  const origin = validOrigin(stringSetting(settings, "siteUrl"));
  const ogImage = stringSetting(settings, "ogImage");
  const favicon = stringSetting(settings, "favicon");
  const keywords = stringSetting(settings, "seoKeywords")
    .split(",").map((k) => k.trim()).filter(Boolean);
  const index = boolSetting(settings, "robotsIndex");
  return {
    metadataBase: new URL(origin),
    title: { default: `${name} | ${title}`, template: `%s | ${name}` },
    description,
    keywords: keywords.length
      ? keywords
      : ["Gokul Saraswat", "Backend SDE", "Java", "Spring Boot", "Microservices", "Kafka", "Redis", "System Design", "Portfolio"],
    authors: [{ name }],
    creator: name,
    alternates: {
      canonical: "/",
      ...(boolSetting(settings, "enableRss")
        ? { types: { "application/rss+xml": "/feed.xml", ...(boolSetting(settings, "enableJsonFeed") ? { "application/feed+json": "/feed.json" } : {}) } }
        : {}),
    },
    openGraph: {
      title: `${name} | ${title}`,
      description,
      url: origin,
      siteName: name,
      type: "website",
      locale: "en_US",
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${name} | ${title}`,
      description,
      creator: stringSetting(settings, "twitterHandle"),
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    robots: { index, follow: index },
    icons: {
      icon: favicon || "/logo.svg",
      apple: "/icons/apple-touch-icon.png",
    },
    appleWebApp: { capable: true, title: stringSetting(settings, "pwaShortName"), statusBarStyle: "black-translucent" },
    manifest: "/manifest.webmanifest",
  };
}

export async function generateViewport(): Promise<Viewport> {
  const settings = await getSiteSettings();
  const theme = stringSetting(settings, "pwaThemeColor");
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: "#ffffff" },
      { media: "(prefers-color-scheme: dark)", color: /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(theme) ? theme : "#101613" },
    ],
  };
}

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