import type { Metadata } from "next";
import { AppFooter } from "@/components/app-footer";
import { AppHeader } from "@/components/app-header";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "VoteInTeams",
  description: "Create an event, invite people by email, and let everyone vote on the date and more.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="app-backdrop min-h-screen overflow-x-clip">
        <Providers>
          <AppHeader />
          <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-10">{children}</main>
          <AppFooter />
        </Providers>
      </body>
    </html>
  );
}
