import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./ui.css";

export const metadata: Metadata = {
  title: "Kindred · Do crypto sectors really move together?",
  description: "Kindred tests every CoinMarketCap category against random groups of the same size, after removing the Bitcoin factor.",
};

export default function Layout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
