import type { Series, Snapshot } from "./types";

const cache = new Map<string, Promise<unknown>>();

function load<T>(url:string):Promise<T> {
  if(!cache.has(url)) cache.set(url, fetch(url).then(response=>{
    if(!response.ok) throw Error(`${url} unavailable`);
    return response.json();
  }).catch(error=>{cache.delete(url); throw error;}));
  return cache.get(url) as Promise<T>;
}

export const loadSnapshot = (source:string) => load<Snapshot>(`/data/${source}.json`);
export const loadSeries = (source:string, days:number) => load<Series>(`/data/${source}-${days}.json`);

/** Panel for a window, falling back to the first window the snapshot has. */
export function panelFor(snapshot:Snapshot, days:number) {
  return snapshot.panels[days] || snapshot.panels[snapshot.meta.windows[0]];
}
