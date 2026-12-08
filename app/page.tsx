import Kindred from "./kindred";
import { snapshotSource } from "./lib/server";

export default function Page() {
  return <Kindred source={snapshotSource()}/>;
}
