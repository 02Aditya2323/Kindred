// Server-only: reads the published snapshot from disk for route handlers.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Series, Snapshot } from "./types";

const DATA = join(process.cwd(), "public/data");

/** Real CMC data wins whenever a published snapshot exists. */
export function snapshotSource():"cmc"|"demo" {
  return existsSync(join(DATA, "cmc.json")) ? "cmc" : "demo";
}

const memo = new Map<string, Promise<unknown>>();
function read<T>(file:string):Promise<T> {
  if(!memo.has(file)) memo.set(file, readFile(join(DATA, file), "utf8").then(JSON.parse).catch(error=>{memo.delete(file); throw error;}));
  return memo.get(file) as Promise<T>;
}

export const readSnapshot = () => read<Snapshot>(`${snapshotSource()}.json`);
export const readResidual = (days:number) => read<Series>(`${snapshotSource()}-${days}.json`).then(s=>s.residual, ()=>undefined);
export const readSeries = (days:number) => read<Series>(`${snapshotSource()}-${days}.json`);
