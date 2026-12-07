export type Coin = {id:number; name:string; symbol:string; rank:number; cap:number; price:number;
  move:number|null; volume:number; categories:string[]; flags?:string[]};
export type Point = {id:number; cluster:number; x:number; y:number; confidence:number;
  overlap:number; beta:number; volatility:number; drawdown:number; peers:[number,number,number][]};
export type Cluster = {id:number; name:string; size:number; color:string; x:number; y:number;
  cap:number; volatility:number; beta:number; cohesion:number|null; members:number[]; categories:Record<string,number>};
export type Category = {name:string; size:number; lift:number; observed:number; baseline:number; q:number;
  p:number; z:number|null; nullInterval:[number,number]; consistentWindows:number[]; spread:number; verdict:string; mix:number[]; members:number[]};
export type Receipt = {id:string; endpoint:string; status:number; credits:number|null; time:string;
  latency:number; excerpt:string; params:Record<string,string|number>};
export type Panel = {days:number; points:Point[]; clusters:Cluster[]; categories:Category[];
  validation:{method:string; stability:number; splitHalf:number; silhouette:number; sizeAgreement:number;
    randomAgreement:number; taxonomyAgreement:number|null; sensitivity:{raw:number;cap:number}; candidates:{method:string;k:number;score:number}[]}};
export type Snapshot = {coins:Coin[]; panels:Record<number,Panel>; meta:{source:"demo"|"cmc"; windows:number[];
  asOf:string; seed:number; factor:string; receipts:Receipt[]; exclusions?:Record<string,number>;
  regime?:{fear:number|null;dominance:number|null;indexMove:number|null}}};
export type Series = {series:number[][]; residual:number[][]};
export type Live = {asOf:string; moves:Record<string,number>; fear:number|null; dominance:number|null;
  indexMove:number|null; credits:number|null; receipts:Receipt[]};
export const compact = new Intl.NumberFormat("en", {notation:"compact", maximumFractionDigits:1});
export const money = (n:number) => "$" + compact.format(n);
export const percent = (n:number) => (n*100).toFixed(1) + "%";
export const signed = (n:number,d=2) => (n>0?"+":"") + n.toFixed(d);
const seriesCache = new Map<string,Promise<Series>>();
export function loadSeries(source:string,days:number) {
  const url=`/data/${source}-${days}.json`;
  if(!seriesCache.has(url)) seriesCache.set(url,fetch(url).then(r=>{
    if(!r.ok) throw Error("Series unavailable");
    return r.json() as Promise<Series>;
  }).catch(error=>{seriesCache.delete(url);throw error;}));
  return seriesCache.get(url)!;
}
