import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import "./polish.css";
import "./workspace.css";

const title = "Tallyara";
const siteUrl = new URL("https://tallyara.rakibhq.xyz");
const socialDescription = "Analytics for builders on Base. Wallets, transactions, and product insights.";
const socialImage = {
  url: "/social/tallyara-v1.png",
  width: 1730,
  height: 909,
  alt: "Tallyara. Analytics for builders on Base. Wallets, transactions, and product insights.",
};

export const viewport: Viewport = { themeColor: "#244e40" };

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title,
  description: "An analytics dashboard for builders on Base. Understand wallets, transactions, and product activity across your applications.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: title,
    title,
    description: socialDescription,
    images: [{
      ...socialImage,
      secureUrl: new URL(socialImage.url, siteUrl),
      type: "image/png",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: socialDescription,
    images: [{ url: socialImage.url, alt: socialImage.alt }],
  },
  icons: {
    icon: [
      { url: "/tallyara-mark.png", type: "image/png", sizes: "180x180" },
      { url: "/tallyara-mark.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: [{ url: "/tallyara-mark.png", type: "image/png", sizes: "180x180" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
