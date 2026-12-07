import { existsSync } from "node:fs";
import { join } from "node:path";
import Kindred from "./kindred";

export default function Page() {
  const source = existsSync(join(process.cwd(), "public/data/cmc.json")) ? "cmc" : "demo";
  return <Kindred source={source}/>;
}
