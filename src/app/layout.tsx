import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TokenTrim — LLM API Cost & Savings Calculator",
  description:
    "See what you spend on LLM APIs and where you can spend less across model choice, prompt caching, batch pricing, routing, and committed capacity.",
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
