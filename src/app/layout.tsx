import type { Metadata } from "next";
import { getPublicAppUrl } from "@/lib/env";
import "./globals.css";

function getSafeMetadataBase(): URL {
  try {
    return new URL(getPublicAppUrl());
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: getSafeMetadataBase(),
  title: {
    default: "TokenTrim — LLM API Cost & Savings Calculator",
    template: "%s | TokenTrim",
  },
  description:
    "See what you spend on LLM APIs and where you can spend less across model choice, prompt caching, batch pricing, routing, and committed capacity.",
  openGraph: {
    type: "website",
    siteName: "TokenTrim by Meterline",
    title: "TokenTrim — LLM API Cost & Savings Calculator",
    description:
      "Deterministic LLM API cost breakdown covering cheaper models, prompt caching, batch pricing, routing, and committed capacity.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim — LLM API Cost & Savings Calculator",
    description:
      "Deterministic LLM API cost breakdown covering cheaper models, prompt caching, batch pricing, routing, and committed capacity.",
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
