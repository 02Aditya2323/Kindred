import type { Metadata } from "next";
import Kindred from "../kindred";
import { snapshotSource } from "../lib/server";

export const metadata: Metadata = { title: "Explore · Kindred" };

export default function Explore() {
  return <Kindred source={snapshotSource()}/>;
}
