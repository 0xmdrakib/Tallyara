import type { Metadata } from "next";
import "./globals.css";
import "./polish.css";

const title = "Tallyara";
const siteUrl = new URL("https://builders.rakibhq.xyz");
const socialDescription = "Analytics for builders on Base. Wallets, transactions, and product insights.";
const socialImage = {
  url: "/social/tallyara-v1.png",
  width: 1730,
  height: 909,
  alt: "Tallyara. Analytics for builders on Base. Wallets, transactions, and product insights.",
};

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
    icon: [{ url: "/tallyara-mark.png", type: "image/png", sizes: "192x192" }],
    apple: "/tallyara-mark.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="theme-color" content="#244e40" /></head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
