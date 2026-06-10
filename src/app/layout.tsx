import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    template: "%s | YHT Thatuvadai Set",
    default: "YHT Thatuvadai Set",
  },
  description:
    "Order delicious thatuvadai and more from YHT Thatuvadai Set. Fast, fresh street food — scan, order, enjoy.",
  keywords: ["thatuvadai", "street food", "YHT", "order online", "fast food"],
  viewport: "width=device-width, initial-scale=1, maximum-scale=1",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
