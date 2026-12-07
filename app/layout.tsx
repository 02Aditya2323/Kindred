import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./ui.css";

export const metadata: Metadata = {
  title: "Kindred · Market Structure Atlas",
  description: "A behavioral atlas for exploring which crypto assets move together.",
};

export default function Layout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
