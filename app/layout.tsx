import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Przepustki",
  description: "Wpisz swój kod i odbierz wiadomość.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}