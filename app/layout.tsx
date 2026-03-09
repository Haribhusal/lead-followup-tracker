import type { Metadata } from "next";

import { AuthProvider } from "@/components/auth-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: "QuireLead | Lead Management",
  description: "Lead management system with imports, followups, notes, and analytics",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans text-[var(--text)]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
