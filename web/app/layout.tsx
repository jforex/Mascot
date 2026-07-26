import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { ConnectBar } from "./connect-bar";
import { RoleProvider } from "./role-context";

export const metadata: Metadata = {
  title: "Mascot — Disaster Triage Insurance",
  description: "Emergency triage payouts on Arc. Insurer-funded, USDC settlement.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>
          <RoleProvider>
            <ConnectBar />
            <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
          </RoleProvider>
        </Providers>
      </body>
    </html>
  );
}
