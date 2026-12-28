import type { Metadata } from "next";
import "@fontsource-variable/inter";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import { BotProtection } from "@/components/bot-protection";
import "./globals.css";

export const metadata: Metadata = {
  title: "Helix Admin",
  description: "Store administration for Helix.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body
        className="min-h-full bg-background text-foreground"
        // Browser extensions (Grammarly is the common one) inject attributes such as
        // `data-gr-ext-installed` / `data-new-gr-c-s-check-loaded` onto <body> before
        // React hydrates. Those attributes are not ours and cannot be rendered on the
        // server, so React reports a mismatch it can never patch. Suppressing it here
        // only covers this element; real mismatches inside the tree still surface.
        suppressHydrationWarning
      >
        <Providers>
          <BotProtection />
          {children}
        </Providers>
      </body>
    </html>
  );
}
