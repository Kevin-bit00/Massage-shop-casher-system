import type { Metadata } from "next";
import "./globals.css";
import "./login.css";
import "./language.css";

export const metadata: Metadata = {
  title: "Massage Shop · Workspace",
  description: "A simple workspace for shop sales, staff clock-ins, service timers and staff sales.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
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
