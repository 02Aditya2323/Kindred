import type { Metadata } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "./ui.css";

export const metadata: Metadata = {
  title: "Kindred · Do crypto sectors really move together?",
  description: "Kindred tests every CoinMarketCap category against random groups of the same size, after removing the Bitcoin factor.",
};

export default function Layout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
