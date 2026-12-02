import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Daily Brew – AI Coffee Assistant",
  description:
    "Chat with our friendly AI barista at Daily Brew for menu details, prices, opening hours, and signature coffee recommendations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${plusJakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF6F0] text-[#2B1B12] font-sans selection:bg-[#C67D3B]/20 selection:text-[#2B1B12]">
        {children}
      </body>
    </html>
  );
}
